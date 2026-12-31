-- Bundle help claim: a booking-linked help request with no helper used to
-- sit in 'requested' forever because RLS only let the two parties see it
-- and there was no helper yet. Verified helpers can now list open bundle
-- requests and claim one atomically (claim = accept, status 'matched').

create or replace function public.is_verified_helper(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = 'public'
as $$
  select exists (
    select 1 from public.helper_profiles h
    where h.user_id = p_user and h.verified and h.active
  );
$$;

revoke all on function public.is_verified_helper(uuid) from public, anon;
grant execute on function public.is_verified_helper(uuid) to authenticated;

-- Open bundle requests for verified helpers. Requester identity is not
-- exposed; only what a helper needs to decide.
create or replace function public.list_open_bundle_help()
returns table (
  id uuid,
  category text,
  region text,
  preferred_at timestamptz,
  hours numeric,
  details text,
  status text,
  created_at timestamptz,
  move_in date,
  city text
)
language sql
stable
security definer
set search_path = 'public'
as $$
  select hr.id, hr.category, hr.region, hr.preferred_at, hr.hours,
         hr.details, hr.status, hr.created_at, b.move_in, l.city
  from public.help_requests hr
  left join public.bookings b on b.id = hr.booking_id
  left join public.listings l on l.id = b.listing_id
  where auth.uid() is not null
    and public.is_verified_helper(auth.uid())
    and hr.helper_id is null
    and hr.booking_id is not null
    and hr.status = 'requested'
    and hr.requester_id <> auth.uid()
  order by hr.created_at asc
  limit 50;
$$;

revoke all on function public.list_open_bundle_help() from public, anon;
grant execute on function public.list_open_bundle_help() to authenticated;

-- Atomic claim: the UPDATE only matches while the request is still open,
-- so two helpers racing cannot both take it. Claiming accepts the request.
create or replace function public.claim_bundle_help(p_id uuid)
returns table (id uuid, status text, helper_id uuid)
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  claimed public.help_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Log in to take a help request' using errcode = '42501';
  end if;
  if not public.is_verified_helper(auth.uid()) then
    raise exception 'Only verified helpers can take bundle help' using errcode = '42501';
  end if;
  update public.help_requests hr
     set helper_id = auth.uid(), status = 'matched', updated_at = now()
   where hr.id = p_id
     and hr.helper_id is null
     and hr.booking_id is not null
     and hr.status = 'requested'
     and hr.requester_id <> auth.uid()
  returning hr.* into claimed;
  if claimed.id is null then
    raise exception 'This help request was already taken or is no longer open'
      using errcode = '23505';
  end if;
  return query select claimed.id, claimed.status, claimed.helper_id;
end;
$$;

revoke all on function public.claim_bundle_help(uuid) from public, anon;
grant execute on function public.claim_bundle_help(uuid) to authenticated;

-- Allow the claim transition in the status guard, and stop helper_id from
-- being reassigned any other way.
create or replace function public.guard_help_status()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  if auth.uid() is null then
    new.updated_at := now();
    return new;
  end if;
  -- Claim: open bundle request taken by a verified helper.
  if old.helper_id is null and new.helper_id = auth.uid()
     and old.status = 'requested' and new.status = 'matched'
     and old.booking_id is not null
     and auth.uid() <> old.requester_id
     and public.is_verified_helper(auth.uid()) then
    new.updated_at := now();
    return new;
  end if;
  if new.helper_id is distinct from old.helper_id then
    raise exception 'Helper cannot be reassigned' using errcode = '42501';
  end if;
  if new.status = old.status then return new; end if;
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
$$;

drop trigger if exists help_requests_guard_status on public.help_requests;
create trigger help_requests_guard_status
  before update of status, helper_id on public.help_requests
  for each row execute function public.guard_help_status();

-- Notify verified helpers when a bundle request opens, and keep the
-- existing party notifications for direct requests and status changes.
create or replace function public.alert_help_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare recipient uuid; alert_kind text; alert_title text;
begin
  if tg_op = 'INSERT' then
    if new.helper_id is null and new.booking_id is not null then
      insert into public.member_alerts(recipient_id, kind, target_id, title)
      select h.user_id, 'help_requested', new.id, 'Open settlement help request'
      from public.helper_profiles h
      where h.verified and h.active and h.user_id <> new.requester_id;
      return new;
    end if;
    recipient := new.helper_id; alert_kind := 'help_requested';
    alert_title := 'New help request';
  elsif new.status is distinct from old.status then
    recipient := case when auth.uid() = new.helper_id then new.requester_id else new.helper_id end;
    alert_kind := 'help_status';
    alert_title := 'Help request ' || new.status;
  else
    return new;
  end if;
  if recipient is not null and recipient is distinct from auth.uid() then
    insert into public.member_alerts(recipient_id, kind, target_id, title)
    values (recipient, alert_kind, new.id, alert_title);
  end if;
  return new;
end;
$$;
