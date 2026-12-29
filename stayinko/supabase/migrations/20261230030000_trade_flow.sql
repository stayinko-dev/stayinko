-- Trade flow: sync reviewed housing_listings into renewal listings,
-- guard booking/help status transitions, review only after approval.

alter table public.listings
  add column if not exists legacy_housing_listing_id uuid
  references public.housing_listings(id) on delete set null;

create unique index if not exists listings_legacy_housing_listing_id_key
  on public.listings(legacy_housing_listing_id)
  where legacy_housing_listing_id is not null;

create or replace function public.sync_housing_listing_to_listings()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_status text;
begin
  if tg_op = 'DELETE' then
    update public.listings set status = 'closed', updated_at = now()
      where legacy_housing_listing_id = old.id;
    return old;
  end if;

  insert into public.users(id) values (new.owner_id)
    on conflict (id) do nothing;

  v_status := case
    when new.published and new.reviewed_at is not null
      and not coalesce(new.moderation_hidden, false) then 'active'
    when new.reviewed_at is not null then 'paused'
    else 'draft'
  end;

  insert into public.listings(
    host_id, title, description, city, neighborhood, university,
    monthly_rent, deposit, stay_type, min_months, status,
    photo_paths, legacy_housing_listing_id)
  values (
    new.owner_id, left(new.name, 120), left(coalesce(new.description,''), 4000),
    left(new.city, 80), left(coalesce(new.station,''), 80),
    left(coalesce(new.university,''), 120),
    greatest(0, least(new.price, 100000000)),
    greatest(0, least(new.deposit, 1000000000)),
    case when new.short_stay then 'both' else 'long' end,
    greatest(1, least(coalesce(new.min_months,1), 60)),
    v_status, coalesce(new.photo_paths, '{}'::text[]), new.id)
  on conflict (legacy_housing_listing_id) where legacy_housing_listing_id is not null
  do update set
    host_id = excluded.host_id, title = excluded.title,
    description = excluded.description, city = excluded.city,
    neighborhood = excluded.neighborhood, university = excluded.university,
    monthly_rent = excluded.monthly_rent, deposit = excluded.deposit,
    stay_type = excluded.stay_type, min_months = excluded.min_months,
    status = excluded.status, photo_paths = excluded.photo_paths,
    updated_at = now();
  return new;
end;
$fn$;

drop trigger if exists housing_listings_sync_listings on public.housing_listings;
create trigger housing_listings_sync_listings
  after insert or update on public.housing_listings
  for each row execute function public.sync_housing_listing_to_listings();
-- Before delete: FK on-delete-set-null would erase the link before an
-- after-delete trigger could find the synced listing.
drop trigger if exists housing_listings_sync_delete on public.housing_listings;
create trigger housing_listings_sync_delete
  before delete on public.housing_listings
  for each row execute function public.sync_housing_listing_to_listings();

-- Backfill existing housing listings.
insert into public.users(id)
  select distinct owner_id from public.housing_listings
  on conflict (id) do nothing;

insert into public.listings(
  host_id, title, description, city, neighborhood, university,
  monthly_rent, deposit, stay_type, min_months, status,
  photo_paths, legacy_housing_listing_id)
select owner_id, left(name,120), left(coalesce(description,''),4000),
  left(city,80), left(coalesce(station,''),80), left(coalesce(university,''),120),
  greatest(0, least(price,100000000)), greatest(0, least(deposit,1000000000)),
  case when short_stay then 'both' else 'long' end,
  greatest(1, least(coalesce(min_months,1),60)),
  case when published and reviewed_at is not null
      and not coalesce(moderation_hidden,false) then 'active'
    when reviewed_at is not null then 'paused' else 'draft' end,
  coalesce(photo_paths,'{}'::text[]), id
from public.housing_listings
on conflict (legacy_housing_listing_id) where legacy_housing_listing_id is not null
do nothing;

-- Booking status transitions: host approves/declines/completes, guest cancels.
create or replace function public.guard_booking_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if new.status = old.status then return new; end if;
  if auth.uid() is null then return new; end if; -- service/management context
  if auth.uid() = old.host_id then
    if (old.status = 'requested' and new.status in ('accepted','declined'))
       or (old.status = 'accepted' and new.status = 'completed') then
      new.updated_at := now(); return new;
    end if;
  elsif auth.uid() = old.guest_id then
    if old.status in ('requested','accepted') and new.status = 'cancelled' then
      new.updated_at := now(); return new;
    end if;
  end if;
  raise exception 'Invalid booking status transition' using errcode = '42501';
end;
$fn$;

drop trigger if exists bookings_guard_status on public.bookings;
create trigger bookings_guard_status
  before update of status on public.bookings
  for each row execute function public.guard_booking_status();

-- Help status transitions: helper accepts, either party cancels early.
create or replace function public.guard_help_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if new.status = old.status then return new; end if;
  if auth.uid() is null then return new; end if;
  if auth.uid() = old.helper_id then
    if (old.status = 'requested' and new.status in ('matched','cancelled'))
       or (old.status = 'matched' and new.status in ('in_progress','completed','cancelled'))
       or (old.status = 'in_progress' and new.status = 'completed') then
      new.updated_at := now(); return new;
    end if;
  elsif auth.uid() = old.requester_id then
    if old.status in ('requested','matched') and new.status = 'cancelled' then
      new.updated_at := now(); return new;
    end if;
  end if;
  raise exception 'Invalid help request status transition' using errcode = '42501';
end;
$fn$;

drop trigger if exists help_requests_guard_status on public.help_requests;
create trigger help_requests_guard_status
  before update of status on public.help_requests
  for each row execute function public.guard_help_status();

-- Reviews tied to a booking require an approved/completed booking by its guest.
create or replace function public.guard_booking_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if new.booking_id is null then return new; end if;
  if auth.uid() is null then return new; end if;
  if not exists (
    select 1 from public.bookings b
    where b.id = new.booking_id and b.guest_id = auth.uid()
      and b.status in ('accepted','completed')
  ) then
    raise exception 'Reviews require an approved booking' using errcode = '42501';
  end if;
  return new;
end;
$fn$;

drop trigger if exists reviews_guard_booking on public.reviews;
create trigger reviews_guard_booking
  before insert on public.reviews
  for each row execute function public.guard_booking_review();
