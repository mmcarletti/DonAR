-- esquema inicial
--
-- Quién ve qué:
--   * Cualquiera (incluso sin login): bancos de sangre y su stock por grupo.
--   * Donante: solo su perfil, sus turnos y sus donaciones.
--   * Personal de un banco (tabla bank_staff): edita el stock de SU banco, ve los turnos de SU
--     banco y el nombre y grupo de quienes reservaron ahí, y registra donaciones en SU banco.
-- Los roles salen de bank_staff, nunca de un claim del token.

create type public.blood_group as enum ('0-', '0+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+');
create type public.stock_level as enum ('normal', 'bajo', 'critico');
create type public.appointment_status as enum ('reservado', 'cancelado', 'asistio', 'no_asistio');

-- ---------------------------------------------------------------- bancos de sangre
create table public.blood_banks (
  id          bigint generated always as identity primary key,
  name        text not null,
  province    text not null,
  city        text not null,
  address     text not null,
  lat         double precision not null,
  lng         double precision not null,
  phone       text,
  hours       text,
  source_url  text,                          -- de dónde sale el dato del banco
  is_demo     boolean not null default true, -- true mientras el banco no cargue datos reales
  created_at  timestamptz not null default now()
);

alter table public.blood_banks enable row level security;
create policy "banks_read_all" on public.blood_banks for select to anon, authenticated using (true);
grant select on public.blood_banks to anon, authenticated;
-- Altas y cambios de bancos: solo por migración o por el administrador (db query).

-- ---------------------------------------------------------------- personal de cada banco
create table public.bank_staff (
  user_id    text not null references auth."user"(id) on delete cascade,
  bank_id    bigint not null references public.blood_banks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, bank_id)
);

alter table public.bank_staff enable row level security;
create policy "staff_see_self" on public.bank_staff for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.bank_staff to authenticated;

-- ---------------------------------------------------------------- stock por grupo
create table public.blood_stock (
  id          bigint generated always as identity primary key,
  bank_id     bigint not null references public.blood_banks(id) on delete cascade,
  blood_group public.blood_group not null,
  level       public.stock_level not null default 'normal',
  updated_at  timestamptz not null default now(),
  updated_by  text references auth."user"(id) on delete set null,
  unique (bank_id, blood_group)
);

create function public.touch_stock() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end $$;

create trigger blood_stock_touch before update on public.blood_stock
  for each row execute function public.touch_stock();

alter table public.blood_stock enable row level security;
create policy "stock_read_all" on public.blood_stock for select to anon, authenticated using (true);
create policy "stock_update_staff" on public.blood_stock for update to authenticated
  using (bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid())))
  with check (bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid())));
grant select on public.blood_stock to anon, authenticated;
grant update (level) on public.blood_stock to authenticated;

-- ---------------------------------------------------------------- donantes
-- Lo mínimo: nombre para mostrar, grupo, zona (provincia y ciudad, sin dirección ni coordenadas)
-- y consentimiento. El sexo es opcional y solo se usa para el máximo anual (4 hombres, 3 mujeres);
-- si no se declara, se aplica el más conservador (3).
create table public.donors (
  user_id         text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name    text not null,
  blood_group     public.blood_group,          -- null si todavía no lo sabe
  sex             text check (sex in ('F', 'M')),
  province        text not null,
  city            text not null,
  notify_by_email boolean not null default true,
  consent_at      timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create index donors_zone_idx on public.donors (province, city);

alter table public.donors enable row level security;
create policy "donor_select_own" on public.donors for select to authenticated
  using (user_id = (select auth.uid()));
create policy "donor_insert_own" on public.donors for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "donor_update_own" on public.donors for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "donor_delete_own" on public.donors for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.donors to authenticated;

-- ---------------------------------------------------------------- turnos
create table public.appointments (
  id         bigint generated always as identity primary key,
  donor_id   text not null default auth.uid() references auth."user"(id) on delete cascade,
  bank_id    bigint not null references public.blood_banks(id) on delete cascade,
  slot_at    timestamptz not null,
  status     public.appointment_status not null default 'reservado',
  created_at timestamptz not null default now()
);

create index appointments_donor_idx on public.appointments (donor_id);
create index appointments_bank_slot_idx on public.appointments (bank_id, slot_at);

alter table public.appointments enable row level security;
create policy "appt_select_donor_or_staff" on public.appointments for select to authenticated using (
  donor_id = (select auth.uid())
  or bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid()))
);
create policy "appt_insert_donor" on public.appointments for insert to authenticated
  with check (donor_id = (select auth.uid()) and status = 'reservado' and slot_at > now());
-- El donante solo puede cancelar el suyo; el personal marca asistió / no asistió en su banco.
create policy "appt_update_donor" on public.appointments for update to authenticated
  using (donor_id = (select auth.uid()) and status = 'reservado')
  with check (donor_id = (select auth.uid()) and status in ('reservado', 'cancelado'));
create policy "appt_update_staff" on public.appointments for update to authenticated
  using (bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid())))
  with check (bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid())));
grant select on public.appointments to authenticated;
grant insert (bank_id, slot_at) on public.appointments to authenticated;
grant update (status) on public.appointments to authenticated;

-- El personal ve nombre y grupo de quien reservó turno en su banco (nada más está en la tabla).
create policy "donor_select_staff" on public.donors for select to authenticated using (
  user_id in (
    select a.donor_id from public.appointments a
    where a.bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid()))
  )
);

-- ---------------------------------------------------------------- donaciones
-- Las registra el personal del banco. El donante puede cargar una donación previa a la app
-- (self_reported) para que el cálculo de "cuándo puedo volver" arranque bien.
create table public.donations (
  id            bigint generated always as identity primary key,
  donor_id      text not null references auth."user"(id) on delete cascade,
  bank_id       bigint references public.blood_banks(id) on delete set null,
  donated_on    date not null,
  self_reported boolean not null default false,
  used_at       timestamptz,                  -- "tu sangre ayudó": lo marca el banco
  recorded_by   text default auth.uid() references auth."user"(id) on delete set null,
  created_at    timestamptz not null default now(),
  check (donated_on <= current_date)
);

create index donations_donor_idx on public.donations (donor_id, donated_on desc);
create index donations_bank_idx on public.donations (bank_id);

alter table public.donations enable row level security;
create policy "donation_select_donor_or_staff" on public.donations for select to authenticated using (
  donor_id = (select auth.uid())
  or bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid()))
);
create policy "donation_insert_self_reported" on public.donations for insert to authenticated
  with check (donor_id = (select auth.uid()) and self_reported and used_at is null);
create policy "donation_insert_staff" on public.donations for insert to authenticated
  with check (
    not self_reported
    and bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid()))
  );
create policy "donation_update_staff" on public.donations for update to authenticated
  using (bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid())))
  with check (bank_id in (select s.bank_id from public.bank_staff s where s.user_id = (select auth.uid())));
create policy "donation_delete_self_reported" on public.donations for delete to authenticated
  using (donor_id = (select auth.uid()) and self_reported);
grant select, delete on public.donations to authenticated;
grant insert (donor_id, bank_id, donated_on, self_reported) on public.donations to authenticated;
grant update (used_at) on public.donations to authenticated;

-- ---------------------------------------------------------------- cuándo puedo volver a donar
-- Criterio oficial (argentina.gob.ar/salud/donarsangre/preguntas): mínimo 2 meses entre
-- donaciones; hasta 4 por año los hombres y 3 las mujeres. Es orientativo: la aptitud la decide
-- siempre el banco. Corre con los permisos de quien llama (RLS), así que solo ve lo propio.
create function public.my_next_donation()
returns table (last_donated_on date, donations_last_year int, yearly_max int, next_possible_on date)
language sql stable set search_path = '' as $$
  with me as (
    select coalesce((select case d.sex when 'M' then 4 else 3 end
                     from public.donors d where d.user_id = (select auth.uid())), 3) as yearly_max
  ),
  mine as (
    select donated_on from public.donations where donor_id = (select auth.uid())
  ),
  last_year as (
    select donated_on from mine where donated_on > current_date - interval '1 year'
  )
  select
    (select max(donated_on) from mine),
    (select count(*)::int from last_year),
    me.yearly_max,
    greatest(
      current_date,
      coalesce((select (max(donated_on) + interval '2 months')::date from mine), current_date),
      -- con el cupo anual lleno, recién cuando la más vieja de los últimos 12 meses salga de la ventana
      case when (select count(*) from last_year) >= me.yearly_max
           then (select (min(donated_on) + interval '1 year' + interval '1 day')::date
                 from (select donated_on from last_year order by donated_on desc limit me.yearly_max) t)
      end
    )
  from me
$$;

revoke execute on function public.my_next_donation() from public, anon;
grant execute on function public.my_next_donation() to authenticated;
