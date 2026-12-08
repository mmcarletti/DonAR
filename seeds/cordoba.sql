-- Córdoba: banco de sangre fijo de Capital y colectas de diciembre de 2026.
--
-- Fuente: Ministerio de Salud de la Provincia de Córdoba, cronograma de colectas de diciembre,
-- publicado el 1/12/2026:
--   https://prensa.cba.gov.ar/donacion-de-sangre-en-cordoba-cronograma-de-colectas-para-diciembre-en-capital-e-interior/
-- Coordenadas: OpenStreetMap (Nominatim), aproximadas; las "s/n" caen en la localidad o la calle.
-- El STOCK es de demostración (is_demo = true): el banco no lo carga en DonAR.
--
-- Se puede correr varias veces: no duplica filas.
--   aws amplifygen3 local backend seed --file seeds/cordoba.sql

-- ------------------------------------------------------------------ banco fijo
insert into public.blood_banks
  (name, province, city, address, lat, lng, phone, hours, appointment_channel, source_url, is_demo)
select
  'Banco de Sangre de la Provincia de Córdoba (ex Hospital San Roque)', 'Córdoba', 'Córdoba',
  'Rosario de Santa Fe 374', -31.41789, -64.17933, null,
  'Turnos de 8 a 13 h',
  'WhatsApp 351 2480189',
  'https://prensa.cba.gov.ar/donacion-de-sangre-en-cordoba-cronograma-de-colectas-para-diciembre-en-capital-e-interior/',
  true
where not exists (
  select 1 from public.blood_banks where name = 'Banco de Sangre de la Provincia de Córdoba (ex Hospital San Roque)'
);

-- Stock de demostración: un grupo crítico y dos bajos, para que la demo muestre avisos.
insert into public.blood_stock (bank_id, blood_group, level)
select b.id, g.grp::public.blood_group, g.lvl::public.stock_level
from public.blood_banks b
cross join (values
  ('0-', 'critico'), ('0+', 'bajo'), ('A-', 'bajo'), ('A+', 'normal'),
  ('B-', 'normal'), ('B+', 'normal'), ('AB-', 'normal'), ('AB+', 'normal')
) as g(grp, lvl)
where b.name = 'Banco de Sangre de la Provincia de Córdoba (ex Hospital San Roque)'
on conflict (bank_id, blood_group) do nothing;

-- ------------------------------------------------------------------ colectas de diciembre
-- Horario de Córdoba (UTC-3). La fuente da solo la hora de inicio, salvo la del Banco de Sangre.
insert into public.blood_drives
  (place_name, address, city, province, lat, lng, starts_at, ends_at, organizer, source_url)
select d.place_name, d.address, d.city, 'Córdoba', d.lat, d.lng, d.starts_at::timestamptz,
       d.ends_at::timestamptz, 'Ministerio de Salud de Córdoba',
       'https://prensa.cba.gov.ar/donacion-de-sangre-en-cordoba-cronograma-de-colectas-para-diciembre-en-capital-e-interior/'
from (values
  ('Hospital Córdoba', 'Av. Patria 656', 'Córdoba', -31.40642, -64.15804, '2026-12-02 08:00-03', null),
  ('Hospital Materno Neonatal', 'Manuel Cardeñosa 2900', 'Córdoba', -31.36974, -64.21352, '2026-12-04 08:00-03', null),
  ('Centro de Entrenamiento de la Federación de Bomberos Voluntarios', 'Eva Perón s/n', 'San Roque', -31.35311, -64.46136, '2026-12-05 07:30-03', null),
  ('Hospital Tránsito Cáceres de Allende', 'Buchardo 1250', 'Córdoba', -31.40523, -64.16953, '2026-12-09 08:00-03', null),
  ('Sindicato de Empleados Públicos (SEP)', 'Corro 269', 'Córdoba', -31.41633, -64.19456, '2026-12-10 08:00-03', null),
  ('Hospital Materno Neonatal', 'Manuel Cardeñosa 2900', 'Córdoba', -31.36974, -64.21352, '2026-12-11 08:00-03', null),
  ('SUM Municipal, Dirección de Turismo', 'Ruta E-53 s/n', 'Agua de Oro', -31.06444, -64.29999, '2026-12-12 08:00-03', null),
  ('Centro Integrador Comunitario', 'General Paz esq. Roque Sáenz Peña', 'Salsipuedes', -31.13133, -64.27897, '2026-12-14 08:30-03', null),
  ('Sede de la Cooperativa', 'Hipólito Yrigoyen 701', 'Las Junturas', -31.83417, -63.44989, '2026-12-15 08:30-03', null),
  ('Legislatura Provincial', 'Av. Emilio Olmos 580', 'Córdoba', -31.41613, -64.17571, '2026-12-16 08:00-03', null),
  ('Hospital Materno Infantil Dr. Arturo U. Illia', 'República de Bolivia s/n', 'La Calera', -31.34230, -64.33802, '2026-12-17 08:30-03', null),
  ('Hospital Materno Neonatal', 'Manuel Cardeñosa 2900', 'Córdoba', -31.36974, -64.21352, '2026-12-18 08:00-03', null),
  ('Banco de Sangre de la Provincia de Córdoba', 'Rosario de Santa Fe 374', 'Córdoba', -31.41789, -64.17933, '2026-12-19 07:30-03', '2026-12-19 12:30-03'),
  ('Hospital Dr. Gumersindo Sayago', 'Brasil 137', 'Villa Carlos Paz', -31.43944, -64.50551, '2026-12-19 08:30-03', null),
  ('Nueva Maternidad Provincial', 'Av. Vélez Sarsfield 2221', 'Córdoba', -31.43969, -64.19501, '2026-12-21 08:00-03', null),
  ('Hospital San Vicente de Paul', 'Colón 150', 'Villa del Rosario', -31.56301, -63.54179, '2026-12-26 08:00-03', null)
) as d(place_name, address, city, lat, lng, starts_at, ends_at)
on conflict (place_name, starts_at) do nothing;
