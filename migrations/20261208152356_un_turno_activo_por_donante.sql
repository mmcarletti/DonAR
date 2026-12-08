-- un turno activo por donante
-- Un donante no puede tener dos turnos "reservado" a la vez: primero cancela o pasa el que tiene.
create unique index appointments_one_active_per_donor
  on public.appointments (donor_id) where status = 'reservado';
