-- Sample supply seed for StayInKo renewal (idempotent-ish).
-- 6 [Sample] listings + 4 Sample helper_profiles.
--
-- public.users.id FKs auth.users(id) and helper_profiles PK is user_id, so
-- reusing the single existing user would allow only ONE helper profile.
-- Instead this creates clearly-labeled sample auth users
-- (sample-*@example.invalid, empty encrypted_password = cannot log in)
-- with fixed UUIDs, then matching public.users rows.
-- listings.is_no_deposit is a generated column (deposit = 0); not inserted.
-- Re-running deletes prior [Sample] listings / Sample helpers first.

do $$
declare
  host1 uuid := 'a0000000-0000-4000-8000-000000000001';
  host2 uuid := 'a0000000-0000-4000-8000-000000000002';
  help1 uuid := 'b0000000-0000-4000-8000-000000000001';
  help2 uuid := 'b0000000-0000-4000-8000-000000000002';
  help3 uuid := 'b0000000-0000-4000-8000-000000000003';
  help4 uuid := 'b0000000-0000-4000-8000-000000000004';
begin
  -- Clean prior sample supply (keep [Sample] community/posts rows).
  delete from public.listings where title like '[Sample]%';
  delete from public.helper_profiles where display_name like 'Sample%';

  -- Sample auth users (no password -> cannot sign in).
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values
    (host1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sample-host-1@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"sample":true}'::jsonb, now(), now()),
    (host2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sample-host-2@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"sample":true}'::jsonb, now(), now()),
    (help1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sample-helper-1@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"sample":true}'::jsonb, now(), now()),
    (help2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sample-helper-2@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"sample":true}'::jsonb, now(), now()),
    (help3, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sample-helper-3@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"sample":true}'::jsonb, now(), now()),
    (help4, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sample-helper-4@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"sample":true}'::jsonb, now(), now())
  on conflict (id) do nothing;

  insert into public.users (id, display_name, role, city, university, preferred_language) values
    (host1, 'Sample Host Seoul',   'host',   'Seoul',   null, 'ko'),
    (host2, 'Sample Host Regional','host',   'Busan',   null, 'ko'),
    (help1, 'Sample Helper Mina',  'helper', 'Seoul',   null, 'en'),
    (help2, 'Sample Helper Yuki',  'helper', 'Seoul',   null, 'ja'),
    (help3, 'Sample Helper Linh',  'helper', 'Busan',   null, 'vi'),
    (help4, 'Sample Helper Wei',   'helper', 'Daejeon', null, 'zh')
  on conflict (id) do update set
    display_name = excluded.display_name,
    role = excluded.role,
    city = excluded.city,
    preferred_language = excluded.preferred_language,
    updated_at = now();

  insert into public.listings (
    host_id, title, description, city, neighborhood, university,
    monthly_rent, deposit, stay_type, min_months, status
  ) values
    (host1, '[Sample] No-deposit studio near Hongik Univ.',
     'Sample listing for preview only. Furnished studio, 5 min from Hongik University station. Utilities included, no deposit for stays of 3+ months.',
     'Seoul', 'Mapo-gu', 'Hongik University', 450000, 0, 'long', 3, 'active'),
    (host1, '[Sample] No-deposit room near Seoul National Univ.',
     'Sample listing for preview only. Quiet room in Sillim, popular with SNU students. No deposit, shared kitchen, utilities included.',
     'Seoul', 'Gwanak-gu', 'Seoul National University', 380000, 0, 'long', 6, 'active'),
    (host2, '[Sample] One-room near Pusan National Univ.',
     'Sample listing for preview only. Bright one-room near PNU main gate. Deposit 1,000,000 KRW, monthly rent includes maintenance fee.',
     'Busan', 'Geumjeong-gu', 'Pusan National University', 320000, 1000000, 'long', 6, 'active'),
    (host2, '[Sample] No-deposit room near KAIST, Daejeon',
     'Sample listing for preview only. Furnished room in Yuseong near KAIST and Chungnam National University. No deposit, short or long stays.',
     'Daejeon', 'Yuseong-gu', 'KAIST', 350000, 0, 'both', 1, 'active'),
    (host2, '[Sample] Budget room near Inha Univ., Incheon',
     'Sample listing for preview only. Budget one-room near Inha University. Small deposit, good for first-semester students.',
     'Incheon', 'Michuhol-gu', 'Inha University', 300000, 500000, 'long', 4, 'active'),
    (host1, '[Sample] No-deposit short stay near Korea Univ.',
     'Sample listing for preview only. Short-stay room in Anam near Korea University. No deposit, monthly billing, ideal while house-hunting.',
     'Seoul', 'Seongbuk-gu', 'Korea University', 520000, 0, 'short', 1, 'active');

  insert into public.helper_profiles (
    user_id, display_name, bio, regions, categories, languages,
    hourly_rate_krw, verified, active
  ) values
    (help1, 'Sample Helper Mina',
     'Sample profile for preview only. I help new students in Seoul with ARC, bank account, SIM card and first-week settlement.',
     array['Seoul'], array['paperwork','settlement'], array['en','ko'], 15000, true, true),
    (help2, 'Sample Helper Yuki',
     'Sample profile for preview only. Japanese-speaking helper in Seoul for hospital visits and translation.',
     array['Seoul'], array['hospital','translation'], array['ja','ko','en'], 18000, true, true),
    (help3, 'Sample Helper Linh',
     'Sample profile for preview only. Vietnamese-speaking helper in Busan for airport pickup and settlement help.',
     array['Busan'], array['airport','settlement'], array['vi','ko'], 12000, true, true),
    (help4, 'Sample Helper Wei',
     'Sample profile for preview only. Chinese-speaking helper in Daejeon for paperwork, hospital and translation support.',
     array['Daejeon'], array['paperwork','hospital','translation'], array['zh','ko'], 15000, true, true)
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    bio = excluded.bio,
    regions = excluded.regions,
    categories = excluded.categories,
    languages = excluded.languages,
    hourly_rate_krw = excluded.hourly_rate_krw,
    verified = excluded.verified,
    active = excluded.active,
    updated_at = now();
end $$;
