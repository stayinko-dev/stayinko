-- Renewal core (2026-12-29): 외국인 유학생·장기 체류자, 숙소 + 입국·생활 정착 헬프.
-- Additive only. Existing tables (community_posts, housing_listings,
-- member_profiles, listing_reservations, listing_messages,
-- stayinko_private.help_requests, help_reviews) are NOT dropped or renamed;
-- the tables below are the renewal canonical model and old data keeps working
-- through the category mapping at the bottom. Apply DB first, frontend second.
begin;

-- pgvector is available on Supabase; local PGlite tests may not ship it, so
-- enable it when present and fall back to float8[] embeddings otherwise.
do $$
begin
  begin
    create extension if not exists vector;
  exception when others then
    raise notice 'pgvector unavailable, post_embeddings will use float8[]: %', sqlerrm;
  end;
end $$;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  role text not null default 'guest' check (role in ('guest','host','helper','operator')),
  city text check (char_length(city) <= 80),
  university text check (char_length(university) <= 120),
  preferred_language text not null default 'en' check (char_length(preferred_language) <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.helper_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  bio text not null default '' check (char_length(bio) <= 1000),
  regions text[] not null default '{}',
  categories text[] not null default '{}'
    check (categories <@ array['hospital','airport','paperwork','translation','settlement','other']),
  languages text[] not null default '{}',
  hourly_rate_krw integer check (hourly_rate_krw is null or hourly_rate_krw between 0 and 1000000),
  verified boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 4000),
  city text not null check (char_length(city) <= 80),
  neighborhood text check (char_length(neighborhood) <= 80),
  university text check (char_length(university) <= 120),
  monthly_rent integer not null check (monthly_rent between 0 and 100000000),
  deposit integer not null default 0 check (deposit between 0 and 1000000000),
  is_no_deposit boolean generated always as (deposit = 0) stored,
  stay_type text not null default 'long' check (stay_type in ('short','long','both')),
  min_months integer not null default 1 check (min_months between 1 and 60),
  status text not null default 'draft' check (status in ('draft','active','paused','closed')),
  photo_paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists listings_active_search_idx
  on public.listings(city, monthly_rent) where status = 'active';
create index if not exists listings_university_idx
  on public.listings(university) where status = 'active';

create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  guest_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  host_id uuid not null references public.users(id) on delete cascade,
  move_in date,
  months integer check (months is null or months between 1 and 60),
  status text not null default 'requested'
    check (status in ('requested','accepted','declined','cancelled','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (guest_id <> host_id)
);
create index if not exists bookings_guest_idx on public.bookings(guest_id, created_at desc);
create index if not exists bookings_host_idx on public.bookings(host_id, created_at desc);

-- Renewal help requests. booking_id bundles settlement help with a stay.
-- (The legacy private intake stays in stayinko_private.help_requests.)
create table if not exists public.help_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  helper_id uuid references public.users(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  category text not null
    check (category in ('hospital','airport','paperwork','translation','settlement','other')),
  region text check (char_length(region) <= 80),
  preferred_at timestamptz,
  hours numeric(4,1) check (hours is null or hours between 0.5 and 40),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'requested'
    check (status in ('requested','matched','in_progress','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (helper_id is null or helper_id <> requester_id)
);
create index if not exists help_requests_requester_idx
  on public.help_requests(requester_id, created_at desc);
create index if not exists help_requests_helper_idx
  on public.help_requests(helper_id, created_at desc) where helper_id is not null;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  recipient_id uuid not null references public.users(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete cascade,
  help_request_id uuid references public.help_requests(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id),
  check (booking_id is not null or help_request_id is not null)
);
create index if not exists messages_booking_idx on public.messages(booking_id, created_at);
create index if not exists messages_help_idx on public.messages(help_request_id, created_at);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  category text not null
    check (category in ('question','info','review','help_request','help_offer')),
  tags text[] not null default '{}',
  subject text not null default '' check (char_length(subject) <= 200),
  body text not null check (char_length(body) between 1 and 8000),
  region text check (char_length(region) <= 80),
  hidden boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_public_idx
  on public.posts(category, created_at desc) where deleted_at is null and not hidden;

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments(post_id, created_at)
  where deleted_at is null;

-- Embedding column type depends on pgvector availability (see top).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'vector') then
    execute $ddl$
      create table if not exists public.post_embeddings (
        post_id uuid primary key references public.posts(id) on delete cascade,
        embedding vector(1536) not null,
        model text not null default 'text-embedding-3-small',
        updated_at timestamptz not null default now()
      )$ddl$;
    execute 'create index if not exists post_embeddings_hnsw_idx
      on public.post_embeddings using hnsw (embedding vector_cosine_ops)';
    execute $fn$
      create or replace function public.match_posts(
        query_embedding vector(1536), match_count integer default 5)
      returns table(id uuid, subject text, body text, similarity double precision)
      language sql stable security invoker set search_path = public as $body$
        select p.id, p.subject, p.body,
               1 - (e.embedding <=> query_embedding) as similarity
        from public.post_embeddings e
        join public.posts p on p.id = e.post_id
        where p.deleted_at is null and not p.hidden
        order by e.embedding <=> query_embedding
        limit greatest(1, least(match_count, 20))
      $body$;
    $fn$;
  else
    execute $ddl$
      create table if not exists public.post_embeddings (
        post_id uuid primary key references public.posts(id) on delete cascade,
        embedding double precision[] not null,
        model text not null default 'text-embedding-3-small',
        updated_at timestamptz not null default now()
      )$ddl$;
  end if;
end $$;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete cascade,
  helper_id uuid references public.users(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  help_request_id uuid references public.help_requests(id) on delete set null,
  rating integer not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 2000),
  created_at timestamptz not null default now(),
  check (listing_id is not null or helper_id is not null)
);
create index if not exists reviews_listing_idx on public.reviews(listing_id, created_at desc);
create index if not exists reviews_helper_idx on public.reviews(helper_id, created_at desc);

-- RLS -----------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.helper_profiles enable row level security;
alter table public.listings enable row level security;
alter table public.favorites enable row level security;
alter table public.bookings enable row level security;
alter table public.help_requests enable row level security;
alter table public.messages enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_embeddings enable row level security;
alter table public.reviews enable row level security;

-- users: signed-in members can see basic profiles; only self can change.
drop policy if exists users_select on public.users;
create policy users_select on public.users for select to authenticated using (true);
drop policy if exists users_insert_self on public.users;
create policy users_insert_self on public.users for insert to authenticated
  with check (id = auth.uid());
drop policy if exists users_update_self on public.users;
create policy users_update_self on public.users for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists users_delete_self on public.users;
create policy users_delete_self on public.users for delete to authenticated
  using (id = auth.uid());

-- helper_profiles: active helpers are public; only self can change.
drop policy if exists helper_profiles_select on public.helper_profiles;
create policy helper_profiles_select on public.helper_profiles for select
  to anon, authenticated using (active or user_id = auth.uid());
drop policy if exists helper_profiles_write_self on public.helper_profiles;
create policy helper_profiles_write_self on public.helper_profiles for all
  to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- listings: active listings are public; only the host can change theirs.
drop policy if exists listings_select on public.listings;
create policy listings_select on public.listings for select
  to anon, authenticated using (status = 'active' or host_id = auth.uid());
drop policy if exists listings_write_host on public.listings;
create policy listings_write_host on public.listings for all
  to authenticated using (host_id = auth.uid()) with check (host_id = auth.uid());

drop policy if exists favorites_own on public.favorites;
create policy favorites_own on public.favorites for all
  to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- bookings / help_requests / messages: parties only.
drop policy if exists bookings_parties on public.bookings;
create policy bookings_parties on public.bookings for select
  to authenticated using (guest_id = auth.uid() or host_id = auth.uid());
drop policy if exists bookings_insert_guest on public.bookings;
create policy bookings_insert_guest on public.bookings for insert
  to authenticated with check (guest_id = auth.uid());
drop policy if exists bookings_update_parties on public.bookings;
create policy bookings_update_parties on public.bookings for update
  to authenticated
  using (guest_id = auth.uid() or host_id = auth.uid())
  with check (guest_id = auth.uid() or host_id = auth.uid());
drop policy if exists bookings_delete_guest on public.bookings;
create policy bookings_delete_guest on public.bookings for delete
  to authenticated using (guest_id = auth.uid());

drop policy if exists help_requests_parties on public.help_requests;
create policy help_requests_parties on public.help_requests for select
  to authenticated using (requester_id = auth.uid() or helper_id = auth.uid());
drop policy if exists help_requests_insert_requester on public.help_requests;
create policy help_requests_insert_requester on public.help_requests for insert
  to authenticated with check (requester_id = auth.uid());
drop policy if exists help_requests_update_parties on public.help_requests;
create policy help_requests_update_parties on public.help_requests for update
  to authenticated
  using (requester_id = auth.uid() or helper_id = auth.uid())
  with check (requester_id = auth.uid() or helper_id = auth.uid());
drop policy if exists help_requests_delete_requester on public.help_requests;
create policy help_requests_delete_requester on public.help_requests for delete
  to authenticated using (requester_id = auth.uid());

drop policy if exists messages_parties on public.messages;
create policy messages_parties on public.messages for select
  to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists messages_insert_sender on public.messages;
create policy messages_insert_sender on public.messages for insert
  to authenticated with check (sender_id = auth.uid() and (
    (booking_id is not null and exists (
      select 1 from public.bookings b where b.id = booking_id
        and auth.uid() in (b.guest_id, b.host_id)
        and recipient_id in (b.guest_id, b.host_id)))
    or (help_request_id is not null and exists (
      select 1 from public.help_requests h where h.id = help_request_id
        and auth.uid() in (h.requester_id, h.helper_id)
        and recipient_id in (h.requester_id, h.helper_id)))));
drop policy if exists messages_update_recipient on public.messages;
create policy messages_update_recipient on public.messages for update
  to authenticated using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- posts / comments: public when not deleted/hidden; only author changes.
drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select
  to anon, authenticated
  using ((deleted_at is null and not hidden) or author_id = auth.uid());
drop policy if exists posts_write_author on public.posts;
create policy posts_write_author on public.posts for all
  to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments for select
  to anon, authenticated using (deleted_at is null or author_id = auth.uid());
drop policy if exists comments_write_author on public.comments;
create policy comments_write_author on public.comments for all
  to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());

-- embeddings follow post visibility; writes are for the post author/service.
drop policy if exists post_embeddings_select on public.post_embeddings;
create policy post_embeddings_select on public.post_embeddings for select
  to anon, authenticated using (exists (
    select 1 from public.posts p where p.id = post_id
      and p.deleted_at is null and not p.hidden));
drop policy if exists post_embeddings_write_author on public.post_embeddings;
create policy post_embeddings_write_author on public.post_embeddings for all
  to authenticated
  using (exists (select 1 from public.posts p
                 where p.id = post_id and p.author_id = auth.uid()))
  with check (exists (select 1 from public.posts p
                      where p.id = post_id and p.author_id = auth.uid()));

drop policy if exists reviews_select on public.reviews;
create policy reviews_select on public.reviews for select to anon, authenticated using (true);
drop policy if exists reviews_write_author on public.reviews;
create policy reviews_write_author on public.reviews for all
  to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());

grant select on public.helper_profiles, public.listings, public.posts,
  public.comments, public.post_embeddings, public.reviews to anon, authenticated;
grant select, insert, update, delete on public.users, public.helper_profiles,
  public.listings, public.favorites, public.bookings, public.help_requests,
  public.messages, public.posts, public.comments, public.post_embeddings,
  public.reviews to authenticated;

-- Bridge to legacy data (additive columns + backfill, nothing deleted) ------
alter table public.housing_listings
  add column if not exists is_no_deposit boolean
  generated always as (deposit = 0) stored;

alter table public.community_posts
  add column if not exists renewal_category text
    check (renewal_category is null or renewal_category in
      ('question','info','review','help_request','help_offer')),
  add column if not exists tags text[] not null default '{}',
  add column if not exists renewal_hidden boolean not null default false,
  add column if not exists deleted_at timestamptz;

update public.community_posts set
  renewal_category = case
    when post_details->>'kind' in ('room','looking') then null
    when post_details->>'kind' = 'question' then 'question'
    when post_details->>'kind' = 'request' then 'help_request'
    when post_details->>'kind' = 'offer' then 'help_offer'
    when topic = 'Review' then 'review'
    else 'info' end,
  tags = case
    when post_details->>'kind' = 'language' then array['language-exchange']
    when post_details->>'kind' = 'food' then array['restaurants']
    when topic = 'Sharing' then array['sharing']
    when topic = 'Korea memory' then array['memory']
    else array['free-talk'] end,
  renewal_hidden = post_details->>'kind' in ('room','looking')
where renewal_category is null;

commit;
