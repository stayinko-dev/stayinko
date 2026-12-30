-- Admin workbench: summary counts + booking queue (additive, operator only).
create or replace function public.operator_admin_summary()
returns table(pending_helpers integer, pending_listings integer, open_reports integer,
              open_bookings integer, open_help_requests integer)
language plpgsql stable security definer set search_path to ''
as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query select
    (select count(*)::int from public.helper_profiles where not (verified and active)),
    (select count(*)::int from public.listings where status <> 'active'),
    coalesce((select reports from public.operator_queue_summary()), 0),
    (select count(*)::int from public.bookings where status in ('requested','pending')),
    (select count(*)::int from public.help_requests where status in ('requested','pending','open'));
end $$;
revoke all on function public.operator_admin_summary() from public, anon;
grant execute on function public.operator_admin_summary() to authenticated;

create or replace function public.operator_booking_queue()
returns table(id uuid, listing_title text, city text, move_in date, months integer,
              status text, created_at timestamptz)
language plpgsql stable security definer set search_path to ''
as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
    select b.id, l.title, l.city, b.move_in, b.months, b.status, b.created_at
    from public.bookings b
    left join public.listings l on l.id = b.listing_id
    order by b.created_at desc
    limit 200;
end $$;
revoke all on function public.operator_booking_queue() from public, anon;
grant execute on function public.operator_booking_queue() to authenticated;
