-- Helper applications (pending until verified), booking/help/message alerts
-- into member_alerts, and a DB-backed ai-ask rate-limit counter.
-- Additive only. Apply before the frontend that uses it.

-- 1) Applicants cannot verify or activate themselves. Only a caller with
--    no auth.uid() (service role / operator SQL) may set verified/active.
create or replace function public.guard_helper_profile_verification()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.verified := false;
      new.active := false;
    else
      if new.verified and not old.verified then new.verified := false; end if;
      if new.active and not new.verified then new.active := false; end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists helper_profiles_guard_verification on public.helper_profiles;
create trigger helper_profiles_guard_verification
  before insert or update on public.helper_profiles
  for each row execute function public.guard_helper_profile_verification();

-- Directory visibility stays active+verified in the client; tighten the
-- select policy so pending profiles are only visible to their owner.
drop policy if exists helper_profiles_select on public.helper_profiles;
create policy helper_profiles_select on public.helper_profiles
  for select using ((active and verified) or user_id = auth.uid());

-- 2) Alerts for booking / help / booking-message events.
alter table public.member_alerts drop constraint if exists member_alerts_kind_check;
alter table public.member_alerts add constraint member_alerts_kind_check check (kind in (
  'content_auto_hidden','help_review','meetup_approved','meetup_reminder',
  'member_follow','message','post_like','post_reply','report_result',
  'reservation_accepted','reservation_cancelled','reservation_declined',
  'reservation_requested','room_reconfirmation',
  'booking_requested','booking_status','help_requested','help_status'));

create or replace function public.alert_booking_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare recipient uuid; alert_kind text; alert_title text;
begin
  if tg_op = 'INSERT' then
    recipient := new.host_id; alert_kind := 'booking_requested';
    alert_title := 'New booking request';
  elsif new.status is distinct from old.status then
    recipient := case when auth.uid() = new.host_id then new.guest_id else new.host_id end;
    alert_kind := 'booking_status';
    alert_title := 'Booking ' || new.status;
  else
    return new;
  end if;
  if recipient is not null and recipient is distinct from auth.uid() then
    insert into public.member_alerts(recipient_id, kind, target_id, title)
    values (recipient, alert_kind, new.id, alert_title);
  end if;
  return new;
end $$;
drop trigger if exists bookings_alert_event on public.bookings;
create trigger bookings_alert_event
  after insert or update of status on public.bookings
  for each row execute function public.alert_booking_event();

create or replace function public.alert_help_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare recipient uuid; alert_kind text; alert_title text;
begin
  if tg_op = 'INSERT' then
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
end $$;
drop trigger if exists help_requests_alert_event on public.help_requests;
create trigger help_requests_alert_event
  after insert or update of status on public.help_requests
  for each row execute function public.alert_help_event();

create or replace function public.alert_booking_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.recipient_id is distinct from new.sender_id then
    insert into public.member_alerts(recipient_id, kind, target_id, title)
    values (new.recipient_id, 'message', new.booking_id, 'New booking message');
  end if;
  return new;
end $$;
drop trigger if exists messages_alert_event on public.messages;
create trigger messages_alert_event
  after insert on public.messages
  for each row execute function public.alert_booking_message();

-- 3) ai-ask rate limit: fixed 60-second window counter per bucket
--    (hashed IP / user id). Only the service role may call the check.
create table if not exists public.ai_ask_rate_limits (
  bucket text primary key,
  window_start timestamptz not null default now(),
  request_count integer not null default 0
);
alter table public.ai_ask_rate_limits enable row level security;
revoke all on public.ai_ask_rate_limits from public, anon, authenticated;

create or replace function public.check_ai_ask_rate_limit(p_bucket text, p_limit integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare current_count integer;
begin
  insert into public.ai_ask_rate_limits(bucket, window_start, request_count)
  values (p_bucket, now(), 1)
  on conflict (bucket) do update set
    window_start = case when public.ai_ask_rate_limits.window_start < now() - interval '60 seconds'
                        then now() else public.ai_ask_rate_limits.window_start end,
    request_count = case when public.ai_ask_rate_limits.window_start < now() - interval '60 seconds'
                         then 1 else public.ai_ask_rate_limits.request_count + 1 end
  returning request_count into current_count;
  return current_count <= greatest(p_limit, 1);
end $$;
revoke all on function public.check_ai_ask_rate_limit(text, integer) from public, anon, authenticated;
grant execute on function public.check_ai_ask_rate_limit(text, integer) to service_role;
