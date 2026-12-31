-- Helper sub-topic selection (2026-12-31): helpers pick detailed items
-- from the 8 help categories; shown as chips on top of their card.
alter table public.helper_profiles
  add column if not exists help_items text[] not null default '{}';

-- Seed sample helpers with topics matching their coarse categories.
update public.helper_profiles set help_items = array[
  'Airport pickup & drop-off','Alien registration card (ARC)',
  'Bank account opening','Hospital accompaniment & interpreting']
where display_name ilike 'Sample Helper Mina%';
update public.helper_profiles set help_items = array[
  'SIM / eSIM purchase','Phone identity verification',
  'Interpreting & translation','Learning Korean']
where display_name ilike 'Sample Helper Yuki%';
update public.helper_profiles set help_items = array[
  'Hospital appointments','Pharmacy help','Restaurants & shopping']
where display_name ilike 'Sample Helper Linh%';
update public.helper_profiles set help_items = array[
  'Dorm & studio search','Rental contract accompaniment',
  'Course registration help','Student ID issuance']
where display_name ilike 'Sample Helper Wei%';
