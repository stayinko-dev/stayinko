-- ALL-IN-ONE packages (2026-12-31): package sub-items become the four
-- tiers BASIC/STANDARD/PREMIUM/VIP. Remap old package picks so helpers
-- who covered packages stay listed on the package page.
update public.helper_profiles set help_items = (
  select coalesce(array_agg(distinct item), '{}')
  from unnest(array_remove(array_remove(array_remove(array_remove(array_remove(array_remove(
    help_items,
    'From arrival to settling in'),
    'Airport pickup + move to stay'),
    'ARC + bank + SIM bundle'),
    'Hospital & government accompaniment package'),
    '1-week / 1-month settlement package'),
    'Dedicated helper assigned')
    || array['STANDARD package (3 days)']) as item)
where help_items && array[
  'From arrival to settling in','Airport pickup + move to stay',
  'ARC + bank + SIM bundle','Hospital & government accompaniment package',
  '1-week / 1-month settlement package','Dedicated helper assigned']
  and display_name not ilike 'Sample Helper%';

-- Sample helpers spread across the four tiers.
update public.helper_profiles set help_items = (
  select array_agg(distinct item)
  from unnest(array_remove(array_remove(help_items,
    'From arrival to settling in'),'Dedicated helper assigned')
    || array['BASIC package (1 day)','STANDARD package (3 days)']) as item)
where display_name ilike 'Sample Helper Mina%';

update public.helper_profiles set help_items = (
  select array_agg(distinct item)
  from unnest(array_remove(help_items,
    '1-week / 1-month settlement package')
    || array['PREMIUM package (7 days)','VIP package (1 month)']) as item)
where display_name ilike 'Sample Helper Wei%';
