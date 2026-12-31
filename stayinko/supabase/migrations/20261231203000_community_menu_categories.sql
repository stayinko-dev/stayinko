-- Community menu (2026-12-31): All / Questions / Life tips / Stay reviews /
-- Share & swap. Old Food/Places/Beauty posts move to Life tips, Sharing posts
-- move to Share & swap. Help and room posts stay out of Community.
-- No post is deleted; sample posts are clearly labelled [Sample].

alter table public.community_posts
  drop constraint if exists community_posts_renewal_category_check;
alter table public.community_posts
  add constraint community_posts_renewal_category_check
  check (renewal_category is null or renewal_category in
    ('question','info','review','help_request','help_offer',
     'food','places','sharing','beauty','tips'));

alter table public.posts drop constraint if exists posts_category_check;
alter table public.posts
  add constraint posts_category_check
  check (category in
    ('question','info','review','help_request','help_offer',
     'food','places','sharing','beauty','tips'));

create or replace function public.community_menu_category(
  p_kind text, p_category text, p_topic text, p_tags text[],
  p_subject text, p_body text, p_renewal text default null)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when p_kind in ('room','looking','request','offer') then null
    when p_topic = 'Review' or p_kind = 'review'
      or coalesce(p_tags,'{}') && array['review','stay-review','stay_review']
      or p_renewal = 'review' then 'review'
    when p_topic = 'Sharing' or p_kind = 'sharing'
      or coalesce(p_tags,'{}') && array['sharing']
      or p_renewal = 'sharing' then 'sharing'
    when p_kind = 'question' or p_renewal = 'question' then 'question'
    when p_renewal in ('food','places','beauty','info','tips') then 'tips'
    when p_renewal in ('help_request','help_offer') then null
    when p_kind in ('food','beauty','travel','language','general')
      or p_topic = 'Korea memory'
      or p_category in ('Food','General','Destinations','Things to see')
      or coalesce(p_tags,'{}') && array['restaurants','food','beauty','places','travel','memory','language-exchange','free-talk']
      then 'tips'
    when p_category = 'Questions & help'
      and coalesce(p_subject,'') !~* '^\[Sample\]\s*(I can help|Need help)\y'
      then 'question'
    else null
  end
$$;

update public.community_posts
set renewal_category = public.community_menu_category(
      post_details->>'kind', category, topic, tags, subject, body, renewal_category);

-- Sync trigger: posts (AI sources) carry the new menu categories.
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

  v_category := public.community_menu_category(
    new.post_details->>'kind', new.category, new.topic, new.tags,
    new.subject, new.body, new.renewal_category);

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

-- Sample posts per menu (idempotent by subject, existing sample author).
insert into public.community_posts
  (author_id, category, subject, body, topic, region, area, post_details, tags, renewal_category)
select a.author_id, v.category, v.subject, v.body, v.topic, v.region, v.area,
       v.post_details::jsonb, v.tags, v.renewal
from (select author_id from public.community_posts
      where subject like '[Sample]%' order by created_at limit 1) a
cross join (values
  ('Questions & help','[Sample] How do I separate trash and recycling?',
   'My building has different bins for food waste, plastic and paper. What goes where, and do I need special bags?','sample','Seoul','','{"kind":"question"}',array['trash','recycling'],'question'),
  ('Questions & help','[Sample] Why is my winter heating bill so high?',
   'My first winter bill was much higher than expected. Is floor heating charged differently, and what temperature do people usually keep?','sample','Seoul','','{"kind":"question"}',array['heating','bills'],'question'),
  ('General','[Sample] Convenience store meals that actually fill you up',
   'A triangle kimbap plus a cup noodle is my late study dinner. Add a boiled egg and it keeps you full until morning.','sample','Seoul','','{"kind":"general"}',array['food','student-life'],'tips'),
  ('General','[Sample] Getting a haircut without speaking Korean',
   'Bring a photo of the style you want and show it when you arrive. Most salons near universities are used to foreign students and it went smoothly.','sample','Seoul','','{"kind":"general"}',array['beauty','salon'],'tips'),
  ('General','[Sample] Quiet studio near Hongik University, loved it',
   'Stayed three months in a small studio near Hongik University. Clean, quiet at night, and the host replied quickly whenever I had a question.','Review','Seoul','','{"kind":"general"}',array['stay-review'],'review'),
  ('General','[Sample] Goshiwon near Seoul National University review',
   'The room was tiny but the shared kitchen was clean and the price included utilities. Good for a first semester while you look for a bigger place.','Review','Seoul','','{"kind":"general"}',array['stay-review'],'review'),
  ('General','[Sample] Bright room in Busan near the beach',
   'Woke up to sea air every morning in Gwangalli. A bit far from campus, but the bus was easy and the neighborhood felt safe after dark.','Review','Busan','','{"kind":"general"}',array['stay-review'],'review'),
  ('General','[Sample] Winter coat swap before leaving Korea',
   'Leaving in February and my warm winter coat will not fit in my suitcase. Would love to pass it to a new student arriving for spring.','Sharing','Seoul','','{"kind":"general"}',array['sharing'],'sharing')
) as v(category, subject, body, topic, region, area, post_details, tags, renewal)
where not exists (
  select 1 from public.community_posts cp where cp.subject = v.subject);


-- Reference sample posts shown at the top of each menu.
insert into public.community_posts
  (author_id, category, subject, body, topic, region, area, post_details, tags, renewal_category)
select a.author_id, v.category, v.subject, v.body, v.topic, v.region, v.area,
       v.post_details::jsonb, v.tags, v.renewal
from (select author_id from public.community_posts
      where subject like '[Sample]%' order by created_at limit 1) a
cross join (values
  ('Questions & help','[Sample] Can I register my ARC address at a no-deposit short stay?',
   'I am staying three months in a no-deposit studio. Can I use this address for my alien registration card, or do I need a long lease?','sample','Seoul','Maya · USA','{"kind":"question"}',array['arc','housing'],'question'),
  ('General','[Sample] Clinics near Sinchon and Yeonnam that treat foreigners',
   'I visited two internal medicine clinics near Sinchon that accept foreign patients and explain things in English. Here is what to bring for your first visit.','sample','Seoul','Linh · Vietnam','{"kind":"general"}',array['hospital','sinchon'],'tips'),
  ('General','[Sample] Honest review: six months in a StayInKo verified studio',
   'Six months in a verified studio near my university: quiet building, fair utility bills, and the host fixed a leaking tap within a day.','Review','Seoul','Jonas · Germany','{"kind":"general"}',array['stay-review'],'review'),
  ('General','[Sample] Desk lamp to give away, looking for a drying rack',
   'I have a spare desk lamp in good condition. Happy to swap it for a folding drying rack if anyone has one they no longer need.','Sharing','Seoul','Sara · Indonesia','{"kind":"general"}',array['sharing'],'sharing')
) as v(category, subject, body, topic, region, area, post_details, tags, renewal)
where not exists (
  select 1 from public.community_posts cp where cp.subject = v.subject);

-- Resync linked posts rows (category/hidden) through the trigger.
update public.community_posts set renewal_category = renewal_category;
