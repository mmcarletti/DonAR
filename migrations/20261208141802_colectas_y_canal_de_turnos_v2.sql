-- colectas y canal de turnos
-- (la migración 20261208141703 quedó vacía: local run la aplicó antes de escribirla)

-- Cómo pide turno hoy cada banco por fuera de DonAR (por ejemplo "WhatsApp 351 2480189").
alter table public.blood_banks add column appointment_channel text;
comment on column public.blood_banks.is_demo is
  'true mientras el stock de este banco sea de demostración (el banco todavía no lo carga en DonAR)';

-- Colectas: jornadas de donación con fecha y lugar, fuera de los bancos fijos (hospitales,
-- sindicatos, municipios). Son datos públicos que publica cada ministerio provincial.
create table public.blood_drives (
  id          bigint generated always as identity primary key,
  place_name  text not null,
  address     text not null,
  city        text not null,
  province    text not null,
  lat         double precision not null,
  lng         double precision not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz,                 -- null si la fuente solo dice "desde las 8"
  organizer   text not null,
  source_url  text not null,
  created_at  timestamptz not null default now(),
  unique (place_name, starts_at),
  check (ends_at is null or ends_at > starts_at)
);

create index blood_drives_starts_idx on public.blood_drives (province, starts_at);

alter table public.blood_drives enable row level security;
create policy "drives_read_all" on public.blood_drives for select to anon, authenticated using (true);
grant select on public.blood_drives to anon, authenticated;
-- Altas: solo el administrador (seeds/ o db query).
