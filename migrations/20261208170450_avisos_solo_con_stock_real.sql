-- avisos solo con stock real
-- "Falta tu grupo" sale solo de bancos que cargan su stock real (is_demo = false): avisarle a una
-- persona por una falta de demostración sería engañarla. "Ya podés volver" no depende del stock.
-- (create or replace conserva los grants; se repiten security definer y search_path.)
create or replace function public.pending_notifications(p_today date default current_date)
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
                              and not bk.is_demo -- nunca avisar por stock de demostración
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