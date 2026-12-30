-- Map pins + helper weekly availability (additive only).
alter table public.listings add column if not exists latitude numeric;
alter table public.listings add column if not exists longitude numeric;
alter table public.helper_profiles add column if not exists available_weekdays integer[] not null default '{}';
-- Sample helpers get sample availability; sample stays keep city-centre fallback pins in the UI.
update public.helper_profiles set available_weekdays = array[1,2,3,4,5]
  where display_name like 'Sample Helper%' and available_weekdays = '{}';
