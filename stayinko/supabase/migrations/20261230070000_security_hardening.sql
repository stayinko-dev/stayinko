-- Security hardening follow-up (2026-12-30 checklist):
-- 1) Re-assert storage bucket size/MIME limits server-side so direct API
--    uploads cannot bypass the frontend validation.
-- 2) Operator anomaly summary for the admin screen (analytics + rate limits).
-- Additive / idempotent only.

update storage.buckets
set public = false,
    file_size_limit = 26214400,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif',
      'video/mp4','video/webm','video/quicktime']
where id = 'community-media';

update storage.buckets
set public = false,
    file_size_limit = 8388608,
    allowed_mime_types = array['application/pdf','image/jpeg','image/png']
where id = 'housing-documents';

update storage.buckets
set public = false,
    file_size_limit = 8388608,
    allowed_mime_types = array['image/jpeg','image/png','image/webp']
where id = 'housing-photos';

update storage.buckets
set public = false,
    file_size_limit = 4194304,
    allowed_mime_types = array['image/jpeg','image/png','image/webp']
where id = 'profile-photos';

create or replace function public.operator_anomaly_summary()
returns table(signal text, observed bigint, threshold bigint, severity text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
  with signals(signal, observed, threshold) as (
    select 'analytics_events_1h',
      (select count(*) from public.analytics_events
        where created_at > now() - interval '1 hour'), 500::bigint
    union all
    select 'ai_ask_submit_1h',
      (select count(*) from public.analytics_events
        where event_name = 'ai_ask_submit'
          and created_at > now() - interval '1 hour'), 120::bigint
    union all
    select 'submit_events_1h',
      (select count(*) from public.analytics_events
        where event_name in ('booking_submit','help_submit')
          and created_at > now() - interval '1 hour'), 50::bigint
    union all
    select 'ai_ask_rate_limit_hits_24h',
      (select count(*) from public.ai_ask_rate_limits
        where window_start > now() - interval '24 hours'
          and ((bucket like 'ip:%' and request_count >= 10)
            or (bucket like 'user:%' and request_count >= 20)
            or (bucket like 'global%' and request_count >= 120))), 3::bigint
  )
  select s.signal, s.observed, s.threshold,
    case when s.observed > s.threshold then 'warning' else 'ok' end
  from signals s
  order by (s.observed > s.threshold) desc, s.signal;
end $$;
revoke all on function public.operator_anomaly_summary() from public, anon;
grant execute on function public.operator_anomaly_summary() to authenticated;

notify pgrst, 'reload schema';
