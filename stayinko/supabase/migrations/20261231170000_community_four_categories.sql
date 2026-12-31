-- Community categories (2026-12-31): Food / Places / Sharing / Beauty only.
-- Help stays in the Help tab. Existing posts are never deleted: posts that
-- clearly belong to a new category are remapped, the rest get
-- renewal_category = null and stay out of the community list and AI sources.
-- Additive: old category values stay allowed by the checks for history.

alter table public.community_posts
  drop constraint if exists community_posts_renewal_category_check;
alter table public.community_posts
  add constraint community_posts_renewal_category_check
  check (renewal_category is null or renewal_category in
    ('question','info','review','help_request','help_offer',
     'food','places','sharing','beauty'));

alter table public.posts drop constraint if exists posts_category_check;
alter table public.posts
  add constraint posts_category_check
  check (category in
    ('question','info','review','help_request','help_offer',
     'food','places','sharing','beauty'));

-- Single mapping used by the backfill and the sync trigger.
create or replace function public.community_four_category(
  p_kind text, p_category text, p_topic text, p_tags text[],
  p_subject text, p_body text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when p_kind in ('room','looking','request','offer') then null
    when p_kind = 'food' or p_category = 'Food'
      or coalesce(p_tags,'{}') && array['restaurants','food'] then 'food'
    when p_kind = 'beauty' or coalesce(p_tags,'{}') && array['beauty'] then 'beauty'
    when p_topic = 'Sharing' or p_kind = 'sharing'
      or coalesce(p_tags,'{}') && array['sharing'] then 'sharing'
    when p_kind = 'travel' or p_category in ('Destinations','Things to see')
      or p_topic = 'Korea memory'
      or coalesce(p_tags,'{}') && array['places','travel','memory'] then 'places'
    when coalesce(p_subject,'') || ' ' || coalesce(p_body,'') ~*
      'salon|haircut|nails?|skincare|beauty|미용|헤어|네일|피부|뷰티' then 'beauty'
    when coalesce(p_subject,'') || ' ' || coalesce(p_body,'') ~*
      'restaurant|tteokbokki|맛집|식당' then 'food'
    when coalesce(p_subject,'') || ' ' || coalesce(p_body,'') ~*
      'han river|bike ride|sightseeing|명소|관광|한강' then 'places'
    when coalesce(p_subject,'') || ' ' || coalesce(p_body,'') ~*
      'sharing|give away|나눔' then 'sharing'
    else null
  end
$$;

-- Remap existing community posts (no deletes, renewal_hidden untouched so
-- room/help posts keep their current visibility rules outside Community).
update public.community_posts
set renewal_category = public.community_four_category(
      post_details->>'kind', category, topic, tags, subject, body),
    tags = case public.community_four_category(
      post_details->>'kind', category, topic, tags, subject, body)
      when 'food' then array(select distinct unnest(coalesce(tags,'{}') || array['restaurants']))
      when 'places' then array(select distinct unnest(coalesce(tags,'{}') || array['places']))
      when 'sharing' then array(select distinct unnest(coalesce(tags,'{}') || array['sharing']))
      when 'beauty' then array(select distinct unnest(coalesce(tags,'{}') || array['beauty']))
      else tags end;

-- Sync trigger: posts (AI sources) only carry the four new categories as
-- visible rows. Unmapped posts stay as hidden rows with their old category.
create or replace function public.sync_community_post_to_posts()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_category text;
  v_hidden boolean;
begin
  if tg_op = 'DELETE' then
    update public.posts
       set hidden = true,
           deleted_at = coalesce(deleted_at, now()),
           updated_at = now()
     where legacy_community_post_id = old.id;
    return old;
  end if;

  begin
    insert into public.users (id, display_name, role, preferred_language)
    values (new.author_id, '', 'guest', 'en')
    on conflict (id) do nothing;
  exception when foreign_key_violation then
    return new;
  end;

  v_category := public.community_four_category(
    new.post_details->>'kind', new.category, new.topic, new.tags,
    new.subject, new.body);
  -- The author may have picked a new category explicitly on a general post.
  if v_category is null and new.renewal_category in ('food','places','sharing','beauty')
     and coalesce(new.post_details->>'kind','') not in ('room','looking','request','offer') then
    v_category := new.renewal_category;
  end if;

  v_hidden := v_category is null
           or coalesce(new.renewal_hidden, false)
           or coalesce(new.moderation_hidden, false)
           or coalesce(new.review_status, 'approved') <> 'approved';

  insert into public.posts (
    author_id, category, tags, subject, body, region,
    hidden, deleted_at, created_at, updated_at, legacy_community_post_id
  ) values (
    new.author_id,
    coalesce(v_category, 'info'),
    coalesce(new.tags, '{}'::text[]),
    left(coalesce(new.subject, ''), 200),
    left(coalesce(nullif(btrim(new.body), ''), nullif(btrim(new.subject), ''), '(no content)'), 8000),
    nullif(left(coalesce(new.region, ''), 80), ''),
    v_hidden,
    new.deleted_at,
    coalesce(new.created_at, now()),
    now(),
    new.id
  )
  on conflict (legacy_community_post_id) do update set
    author_id  = excluded.author_id,
    category   = excluded.category,
    tags       = excluded.tags,
    subject    = excluded.subject,
    body       = excluded.body,
    region     = excluded.region,
    hidden     = excluded.hidden,
    deleted_at = excluded.deleted_at,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists trg_sync_community_post_to_posts on public.community_posts;
create trigger trg_sync_community_post_to_posts
  after insert or update or delete on public.community_posts
  for each row execute function public.sync_community_post_to_posts();

-- Backfill posts rows that are not linked to community_posts (sample batch):
-- visible only when they map to a new category by tags/subject/body.
update public.posts
set category = coalesce(
      public.community_four_category(null, null, null, tags, subject, body),
      category),
    hidden = public.community_four_category(null, null, null, tags, subject, body) is null
where legacy_community_post_id is null;

-- Touch linked rows so the trigger resyncs category/hidden.
update public.community_posts set renewal_category = renewal_category;
