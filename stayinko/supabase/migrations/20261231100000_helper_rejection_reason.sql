-- Helper rejection reason: operators record why an application was rejected
-- so the applicant can see it and reapply. Additive; apply before the
-- frontend that reads review_status / rejection_reason.
-- The old two-argument operator_review_helper call keeps working through
-- the p_reason default, and the applications RPC only gains columns.

alter table public.helper_profiles
  add column if not exists review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected')),
  add column if not exists rejection_reason text
    check (rejection_reason is null or char_length(rejection_reason) <= 500),
  add column if not exists reviewed_at timestamptz;

-- Existing verified helpers were already approved; everyone else is still
-- a pending applicant (nobody was recorded as rejected before this).
update public.helper_profiles
   set review_status = 'approved'
 where verified and review_status = 'pending';

-- Applicants still cannot verify themselves or edit their review outcome.
-- Editing their own profile after a rejection counts as reapplying: the
-- application goes back to pending and the old reason is cleared.
create or replace function public.guard_helper_profile_verification()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_stayinko_operator() then
    if tg_op = 'INSERT' then
      new.verified := false;
      new.active := false;
      new.review_status := 'pending';
      new.rejection_reason := null;
      new.reviewed_at := null;
    else
      if new.verified and not old.verified then new.verified := false; end if;
      if new.active and not new.verified then new.active := false; end if;
      if old.review_status = 'rejected' and not new.verified then
        new.review_status := 'pending';
        new.rejection_reason := null;
        new.reviewed_at := null;
      else
        new.review_status := old.review_status;
        new.rejection_reason := old.rejection_reason;
        new.reviewed_at := old.reviewed_at;
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop function if exists public.operator_helper_applications();
create function public.operator_helper_applications()
returns table(user_id uuid, display_name text, bio text, regions text[],
              categories text[], languages text[], hourly_rate_krw integer,
              verified boolean, active boolean, created_at timestamptz,
              review_status text, rejection_reason text,
              reviewed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
    select h.user_id, h.display_name, h.bio, h.regions, h.categories,
           h.languages, h.hourly_rate_krw, h.verified, h.active, h.created_at,
           h.review_status, h.rejection_reason, h.reviewed_at
    from public.helper_profiles h
    order by (h.review_status = 'pending') desc,
             (h.verified and h.active), h.created_at desc
    limit 200;
end $$;
revoke all on function public.operator_helper_applications() from public, anon;
grant execute on function public.operator_helper_applications() to authenticated;

drop function if exists public.operator_review_helper(uuid, boolean);
create function public.operator_review_helper(
  p_user_id uuid, p_approve boolean, p_reason text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  update public.helper_profiles
     set verified = p_approve,
         active = p_approve,
         review_status = case when p_approve then 'approved' else 'rejected' end,
         rejection_reason = case when p_approve then null
           else nullif(left(trim(coalesce(p_reason, '')), 500), '') end,
         reviewed_at = now()
   where user_id = p_user_id;
  return found;
end $$;
revoke all on function public.operator_review_helper(uuid, boolean, text)
  from public, anon;
grant execute on function public.operator_review_helper(uuid, boolean, text)
  to authenticated;
notify pgrst, 'reload schema';
