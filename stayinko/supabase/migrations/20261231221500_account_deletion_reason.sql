begin;

alter table stayinko_private.account_deletion_requests
  add column if not exists reason text
  check (reason is null or char_length(reason) between 1 and 600);

create or replace function public.request_account_deletion_with_reason(p_reason text)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Sign-in required' using errcode='42501'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 1 or char_length(p_reason) > 600 then
    raise exception 'Invalid request' using errcode='22023';
  end if;
  insert into stayinko_private.account_deletion_requests(member_id, reason)
  values(actor, btrim(p_reason))
  on conflict(member_id) do update set reason = excluded.reason;
  return (select requested_at from stayinko_private.account_deletion_requests where member_id=actor);
end;
$$;

revoke all on function public.request_account_deletion_with_reason(text) from public, anon;
grant execute on function public.request_account_deletion_with_reason(text) to authenticated;

notify pgrst,'reload schema';
commit;
