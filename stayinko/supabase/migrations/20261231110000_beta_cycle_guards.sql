-- Beta cycle guards found with real test accounts (2026-12-31):
-- 1) A host could insert directly into public.listings with status='active',
--    bypassing operator housing review entirely.
-- 2) Bookings accepted past move-in dates, stays shorter than the listing
--    minimum, mismatched hosts, inactive listings, and exact duplicates.
-- 3) Help requests could target unverified/invisible helpers and past times.
-- 4) Helper reviews could be written before the help was completed.

create or replace function public.guard_listing_activation()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if new.status <> 'active' or auth.uid() is null then
    return new;
  end if;
  if exists (select 1 from stayinko_private.help_operators where user_id = auth.uid()) then
    return new;
  end if;
  -- The housing sync trigger may activate only an operator-reviewed,
  -- published, non-hidden housing listing owned by the same host.
  if new.legacy_housing_listing_id is not null and exists (
    select 1 from public.housing_listings h
    where h.id = new.legacy_housing_listing_id
      and h.owner_id = new.host_id
      and h.published
      and h.reviewed_at is not null
      and not coalesce(h.moderation_hidden, false)
  ) then
    return new;
  end if;
  raise exception 'Listing requires operator approval' using errcode = '42501';
end;
$function$;

drop trigger if exists listings_guard_activation on public.listings;
create trigger listings_guard_activation
  before insert or update of status, legacy_housing_listing_id, host_id
  on public.listings
  for each row execute function public.guard_listing_activation();

create or replace function public.guard_booking_insert()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_listing public.listings%rowtype;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null then
    return new;
  end if;
  select * into v_listing from public.listings where id = new.listing_id;
  if not found or v_listing.status <> 'active' then
    raise exception 'Listing is not available for booking' using errcode = '42501';
  end if;
  if new.host_id <> v_listing.host_id then
    raise exception 'Booking host does not match listing' using errcode = '42501';
  end if;
  if new.move_in is null or new.move_in < v_today then
    raise exception 'Move-in date must be today or later' using errcode = '22023';
  end if;
  if new.months is null or new.months < greatest(1, coalesce(v_listing.min_months, 1)) then
    raise exception 'Stay is shorter than the listing minimum' using errcode = '22023';
  end if;
  return new;
end;
$function$;

drop trigger if exists bookings_guard_insert on public.bookings;
create trigger bookings_guard_insert
  before insert on public.bookings
  for each row execute function public.guard_booking_insert();

create unique index if not exists bookings_no_exact_duplicate_idx
  on public.bookings (guest_id, listing_id, move_in)
  where status in ('requested', 'accepted');

create or replace function public.guard_help_request_insert()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.helper_id is not null and not exists (
    select 1 from public.helper_profiles h
    where h.user_id = new.helper_id and h.verified and h.active
  ) then
    raise exception 'Helper is not verified yet' using errcode = '42501';
  end if;
  if new.preferred_at is not null and new.preferred_at < now() then
    raise exception 'Preferred time must be in the future' using errcode = '22023';
  end if;
  if length(btrim(coalesce(new.details, ''))) = 0 then
    raise exception 'Help details are required' using errcode = '22023';
  end if;
  return new;
end;
$function$;

drop trigger if exists help_requests_guard_insert on public.help_requests;
create trigger help_requests_guard_insert
  before insert on public.help_requests
  for each row execute function public.guard_help_request_insert();

create or replace function public.guard_help_review()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if new.help_request_id is null or auth.uid() is null then
    return new;
  end if;
  if not exists (
    select 1 from public.help_requests h
    where h.id = new.help_request_id
      and h.requester_id = auth.uid()
      and h.helper_id = new.helper_id
      and h.status = 'completed'
  ) then
    raise exception 'Reviews require completed help' using errcode = '42501';
  end if;
  return new;
end;
$function$;

drop trigger if exists reviews_guard_help on public.reviews;
create trigger reviews_guard_help
  before insert on public.reviews
  for each row execute function public.guard_help_review();
