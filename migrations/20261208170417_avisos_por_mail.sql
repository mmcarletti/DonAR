-- avisos por mail
--
-- Registro de avisos enviados: evita repetir y permite auditar. Solo el servidor (service_role,
-- una Lambda firmada con IAM) escribe; cada donante puede leer los suyos.
create table public.notifications (
  id        bigint generated always as identity primary key,
  donor_id  text not null references auth."user"(id) on delete cascade,
  kind      text not null check (kind in ('falta_grupo', 'podes_volver')),
  ref       text not null, -- qué disparó el aviso: 'banco:<id>:<grupo>:<semana ISO>' o 'desde:<fecha>'
  sent_at   timestamptz not null default now(),
  unique (donor_id, kind, ref)
);

create index notifications_donor_idx on public.notifications (donor_id, kind, sent_at desc);

alter table public.notifications enable row level security;
create policy "notif_select_own" on public.notifications for select to authenticated
  using (donor_id = (select auth.uid()));
grant select on public.notifications to authenticated;
grant select, insert on public.notifications to service_role;

-- Cuándo puede volver a donar un donante cualquiera (la versión "my_" usa auth.uid()).
-- Mismo criterio: 2 meses entre donaciones y máximo anual de 4 (M) o 3 (F o sin declarar).
create function public.next_donation_for(p_donor text, p_today date)
returns date language sql stable set search_path = '' as $$
  with mine as (
    select donated_on from public.donations where donor_id = p_donor
  ),
  last_year as (
    select donated_on from mine where donated_on > p_today - interval '1 year'
  ),
  me as (
    select coalesce((select case d.sex when 'M' then 4 else 3 end
                     from public.donors d where d.user_id = p_donor), 3) as yearly_max
  )
  select greatest(
    p_today,
    coalesce((select (max(donated_on) + interval '2 months')::date from mine), p_today),
    case when (select count(*) from last_year) >= me.yearly_max
         then (select (min(donated_on) + interval '1 year' + interval '1 day')::date
               from (select donated_on from last_year order by donated_on desc limit me.yearly_max) t)
    end
  )
  from me
$$;

revoke execute on function public.next_donation_for(text, date) from public, anon, authenticated;
grant execute on function public.next_donation_for(text, date) to service_role;

-- Quién necesita un aviso hoy. Lee el mail del login (auth."user"), así que es SECURITY DEFINER y
-- solo la puede ejecutar service_role: nunca un visitante ni un donante.
--
-- falta_grupo: el grupo del donante está bajo o crítico en un banco de su provincia, el donante
--   ya puede donar, no tiene un turno reservado y no recibió otro "falta_grupo" en los últimos
--   7 días. Uno por (banco, grupo) por semana.
-- podes_volver: el donante donó alguna vez, ya pasó el intervalo y todavía no le avisamos para
--   esa fecha.
-- En los dos casos: mail verificado y avisos activados en su perfil.
create function public.pending_notifications(p_today date default current_date)
returns table (
  donor_id text,
  email text,
  display_name text,
  kind text,
  ref text,
  blood_group public.blood_group,
  level public.stock_level,
  bank_name text,
  bank_address text,
  bank_city text,
  appointment_channel text,
  next_possible_on date
)
language sql stable security definer set search_path = '' as $$
  with base as (
    select d.user_id, u.email, d.display_name, d.blood_group, d.province,
           public.next_donation_for(d.user_id, p_today) as next_on,
           exists (select 1 from public.donations x where x.donor_id = d.user_id) as has_donated,
           exists (select 1 from public.appointments a
                   where a.donor_id = d.user_id and a.status = 'reservado' and a.slot_at >= now()) as has_turn
    from public.donors d
    join auth."user" u on u.id = d.user_id
    where d.notify_by_email and u."emailVerified"
  ),
  falta as (
    select distinct on (b.user_id)
           b.user_id, b.email, b.display_name, 'falta_grupo'::text as kind,
           'banco:' || bk.id || ':' || s.blood_group || ':' || to_char(p_today, 'IYYY-IW') as ref,
           s.blood_group, s.level, bk.name, bk.address, bk.city, bk.appointment_channel, b.next_on
    from base b
    join public.blood_stock s on s.blood_group = b.blood_group and s.level <> 'normal'
    join public.blood_banks bk on bk.id = s.bank_id and bk.province = b.province
    where b.next_on <= p_today
      and not b.has_turn
      and not exists (select 1 from public.notifications n
                      where n.donor_id = b.user_id and n.kind = 'falta_grupo'
                        and n.sent_at > p_today - interval '7 days')
    order by b.user_id, (s.level = 'critico') desc, bk.name
  ),
  volver as (
    select b.user_id, b.email, b.display_name, 'podes_volver'::text,
           'desde:' || b.next_on,
           b.blood_group, null::public.stock_level, null::text, null::text, null::text, null::text, b.next_on
    from base b
    where b.has_donated and b.next_on <= p_today and not b.has_turn
      and not exists (select 1 from public.notifications n
                      where n.donor_id = b.user_id and n.kind = 'podes_volver'
                        and n.ref = 'desde:' || b.next_on)
      -- si el mismo día ya corresponde "falta_grupo", ese aviso alcanza
      and b.user_id not in (select user_id from falta)
  )
  select * from falta
  union all
  select * from volver
$$;

revoke execute on function public.pending_notifications(date) from public, anon, authenticated;
grant execute on function public.pending_notifications(date) to service_role;