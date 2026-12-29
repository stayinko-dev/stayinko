-- Settlement checklist progress + anonymous analytics.
-- Additive. Analytics stores event name + page path only (no user id,
-- no query string, no free text). Apply before the frontend that uses it.

create table if not exists public.settlement_checklist_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null check (item_key ~ '^[a-z0-9-]{2,60}$'),
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_key)
);
alter table public.settlement_checklist_progress enable row level security;
drop policy if exists "own checklist progress" on public.settlement_checklist_progress;
create policy "own checklist progress" on public.settlement_checklist_progress
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.touch_checklist_progress()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists settlement_checklist_progress_touch
  on public.settlement_checklist_progress;
create trigger settlement_checklist_progress_touch
  before update on public.settlement_checklist_progress
  for each row execute function public.touch_checklist_progress();

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  event_name text not null check (event_name in (
    'page_view','stay_click','help_request_click','community_click',
    'booking_submit','help_submit','checklist_done','checklist_undone',
    'onboarding_step','onboarding_dismissed','ai_ask_submit')),
  page_path text not null default '/' check (
    char_length(page_path) <= 120 and page_path !~ '[?#@]'),
  created_at timestamptz not null default now()
);
create index if not exists analytics_events_created_idx
  on public.analytics_events (created_at desc);
alter table public.analytics_events enable row level security;
-- No direct table access: writes go through the RPC, reads are operator-only.
revoke all on public.analytics_events from public, anon, authenticated;

create or replace function public.track_analytics_event(p_event text, p_page text default '/')
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  clean_page text := left(coalesce(nullif(split_part(coalesce(p_page,'/'), '?', 1), ''), '/'), 120);
begin
  if p_event not in ('page_view','stay_click','help_request_click','community_click',
      'booking_submit','help_submit','checklist_done','checklist_undone',
      'onboarding_step','onboarding_dismissed','ai_ask_submit') then
    return false;
  end if;
  if clean_page ~ '[#@]' then clean_page := '/'; end if;
  -- Light abuse guard: cap total writes per minute.
  if (select count(*) from public.analytics_events
       where created_at > now() - interval '1 minute') >= 600 then
    return false;
  end if;
  insert into public.analytics_events (event_name, page_path)
  values (p_event, clean_page);
  return true;
end $$;
revoke all on function public.track_analytics_event(text, text) from public;
grant execute on function public.track_analytics_event(text, text) to anon, authenticated;

create or replace function public.operator_analytics_summary()
returns table(event_name text, event_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
    select e.event_name, count(*)::bigint
    from public.analytics_events e
    where e.created_at >= now() - interval '7 days'
    group by e.event_name
    order by count(*) desc;
end $$;
revoke all on function public.operator_analytics_summary() from public, anon;
grant execute on function public.operator_analytics_summary() to authenticated;
notify pgrst, 'reload schema';
