-- Sample helper category coverage (2026-12-31): category pages now list
-- only helpers who picked that category's sub-items, so spread the sample
-- helpers across all 8 categories (travel and package had none).
-- Append-only and idempotent: existing picks are kept, duplicates removed.
update public.helper_profiles set help_items = (
  select array_agg(distinct item)
  from unnest(help_items || array[
    'From arrival to settling in','Dedicated helper assigned']) as item)
where display_name ilike 'Sample Helper Mina%';

update public.helper_profiles set help_items = (
  select array_agg(distinct item)
  from unnest(help_items || array[
    'K-POP / K-Beauty experiences']) as item)
where display_name ilike 'Sample Helper Yuki%';

update public.helper_profiles set help_items = (
  select array_agg(distinct item)
  from unnest(help_items || array[
    'Seoul & regional tours','Weekend trips']) as item)
where display_name ilike 'Sample Helper Linh%';

update public.helper_profiles set help_items = (
  select array_agg(distinct item)
  from unnest(help_items || array[
    '1-week / 1-month settlement package']) as item)
where display_name ilike 'Sample Helper Wei%';
