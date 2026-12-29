-- Operator helper verification + listing review queue.
-- Admin = stayinko_private.help_operators (existing operator authority).
-- Additive. Apply before the frontend that uses it.

create schema if not exists stayinko_private;
create table if not exists stayinko_private.help_operators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table stayinko_private.help_operators enable row level security;
revoke all on stayinko_private.help_operators from public, anon, authenticated;

create or replace function public.is_stayinko_operator()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from stayinko_private.help_operators where user_id = auth.uid())
$$;
revoke all on function public.is_stayinko_operator() from public, anon;
grant execute on function public.is_stayinko_operator() to authenticated;

-- Applicants still cannot verify themselves; operators (and service role,
-- where auth.uid() is null) may.
create or replace function public.guard_helper_profile_verification()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_stayinko_operator() then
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

create or replace function public.operator_helper_applications()
returns table(user_id uuid, display_name text, bio text, regions text[],
              categories text[], languages text[], hourly_rate_krw integer,
              verified boolean, active boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
    select h.user_id, h.display_name, h.bio, h.regions, h.categories,
           h.languages, h.hourly_rate_krw, h.verified, h.active, h.created_at
    from public.helper_profiles h
    order by (h.verified and h.active), h.created_at desc
    limit 200;
end $$;
revoke all on function public.operator_helper_applications() from public, anon;
grant execute on function public.operator_helper_applications() to authenticated;

create or replace function public.operator_review_helper(p_user_id uuid, p_approve boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  update public.helper_profiles
     set verified = p_approve, active = p_approve
   where user_id = p_user_id;
  return found;
end $$;
revoke all on function public.operator_review_helper(uuid, boolean) from public, anon;
grant execute on function public.operator_review_helper(uuid, boolean) to authenticated;

create or replace function public.operator_listing_queue()
returns table(id uuid, title text, city text, monthly_rent integer,
              deposit integer, status text, published boolean,
              reviewed_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_stayinko_operator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
    select l.id, coalesce(h.name, l.title), l.city, l.monthly_rent, l.deposit,
           l.status, coalesce(h.published, l.status = 'active'),
           h.reviewed_at, l.created_at
    from public.listings l
    left join public.housing_listings h on h.id = l.legacy_housing_listing_id
    order by (l.status = 'active'), l.created_at desc
    limit 200;
end $$;
revoke all on function public.operator_listing_queue() from public, anon;
grant execute on function public.operator_listing_queue() to authenticated;
notify pgrst, 'reload schema';
