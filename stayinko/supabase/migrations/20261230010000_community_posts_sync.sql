-- 20261230010000_community_posts_sync
-- Sync public.community_posts -> public.posts so ai-ask (which searches
-- public.posts) finds posts written through the community UI.
--
-- Decisions:
-- * Stable link: posts.legacy_community_post_id (uuid, unique, no FK so a
--   hard delete in community_posts can soft-delete the posts row instead of
--   cascading / nulling the link before the trigger runs).
-- * Category: renewal_category when it is a valid posts category, else map
--   legacy category ('Questions & help' -> question, everything else -> info).
--   Legacy room posts (category='Places to stay', renewal_category null) are
--   forced hidden so they never surface as community info posts.
-- * Hidden when renewal_hidden OR moderation_hidden OR review not approved
--   OR legacy room post. deleted_at is mirrored.
-- * Author: posts.author_id FKs public.users, whose id FKs auth.users.
--   The trigger creates the public.users row if missing; if the author is
--   not an auth user at all, sync is skipped rather than breaking the
--   community post write.
-- * Backfill: link the 10 existing [Sample] posts rows to their
--   community_posts counterparts by unique subject + author, then insert
--   the remaining visible/approved community posts (13 legacy visible).
--   Hidden legacy room posts are not backfilled; if one is later unhidden,
--   the UPDATE trigger upserts it.

alter table public.posts
  add column if not exists legacy_community_post_id uuid;

create unique index if not exists posts_legacy_community_post_id_key
  on public.posts (legacy_community_post_id);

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

  -- Ensure the author exists in public.users (posts.author_id FK).
  begin
    insert into public.users (id, display_name, role, preferred_language)
    values (new.author_id, '', 'guest', 'en')
    on conflict (id) do nothing;
  exception when foreign_key_violation then
    -- Author is not an auth.users row; skip sync, do not block posting.
    return new;
  end;

  if new.renewal_category in ('question','info','review','help_request','help_offer') then
    v_category := new.renewal_category;
  elsif new.category = 'Questions & help' then
    v_category := 'question';
  else
    v_category := 'info';
  end if;

  v_hidden := coalesce(new.renewal_hidden, false)
           or coalesce(new.moderation_hidden, false)
           or coalesce(new.review_status, 'approved') <> 'approved'
           or (new.renewal_category is null and new.category = 'Places to stay');

  insert into public.posts (
    author_id, category, tags, subject, body, region,
    hidden, deleted_at, created_at, updated_at, legacy_community_post_id
  ) values (
    new.author_id,
    v_category,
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

-- Backfill step 1: link existing posts rows (the [Sample] batch already in
-- both tables) to community_posts by subject + author, only when the
-- subject is unique within community_posts so we never link ambiguously.
update public.posts p
   set legacy_community_post_id = cp.id
  from public.community_posts cp
 where p.legacy_community_post_id is null
   and cp.subject = p.subject
   and cp.author_id = p.author_id
   and (select count(*) from public.community_posts cp2
         where cp2.subject = cp.subject) = 1
   and not exists (select 1 from public.posts p2
                    where p2.legacy_community_post_id = cp.id);

-- Backfill step 2: insert remaining visible, approved community posts that
-- are not linked yet (legacy visible posts). Author must exist in
-- public.users (FK); rows whose author has no users row are skipped here
-- and will sync on their next update once the users row exists.
insert into public.posts (
  author_id, category, tags, subject, body, region,
  hidden, deleted_at, created_at, updated_at, legacy_community_post_id
)
select
  cp.author_id,
  case
    when cp.renewal_category in ('question','info','review','help_request','help_offer')
      then cp.renewal_category
    when cp.category = 'Questions & help' then 'question'
    else 'info'
  end,
  coalesce(cp.tags, '{}'::text[]),
  left(coalesce(cp.subject, ''), 200),
  left(coalesce(nullif(btrim(cp.body), ''), nullif(btrim(cp.subject), ''), '(no content)'), 8000),
  nullif(left(coalesce(cp.region, ''), 80), ''),
  false,
  cp.deleted_at,
  coalesce(cp.created_at, now()),
  now(),
  cp.id
from public.community_posts cp
where coalesce(cp.renewal_hidden, false) = false
  and coalesce(cp.moderation_hidden, false) = false
  and coalesce(cp.review_status, 'approved') = 'approved'
  and cp.deleted_at is null
  and not (cp.renewal_category is null and cp.category = 'Places to stay')
  and exists (select 1 from public.users u where u.id = cp.author_id)
  and not exists (select 1 from public.posts p
                   where p.legacy_community_post_id = cp.id)
on conflict (legacy_community_post_id) do nothing;
