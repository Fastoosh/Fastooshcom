-- Google and link-preview texts of the new home page.
-- Run once in the Supabase SQL editor, then press Republish in the admin.
-- The current texts are kept in home_seo_backup_2026_12 (undo: home_seo_undo.sql).

CREATE TABLE IF NOT EXISTS home_seo_backup_2026_12 AS
  SELECT key, value FROM kv_store_e07959ec WHERE key = 'seo:home';
ALTER TABLE home_seo_backup_2026_12 ENABLE ROW LEVEL SECURITY;

UPDATE kv_store_e07959ec
SET value = value || jsonb_build_object(
  'title',              'Fastoosh | Motion Design Studio & After Effects Tools',
  'description',        'Motion design, interface animation, websites and After Effects tools. Ten years of experience, working remotely with teams everywhere.',
  'keywords',           'motion design studio, interface animation, UI animation, motion design system, Lottie animation, web design, After Effects tools, Fastoosh',
  'ogTitle',            'Fastoosh | We put brands in motion',
  'ogDescription',      'Motion design, interface animation, websites and After Effects tools. Ten years of experience, working remotely with teams everywhere.',
  'twitterTitle',       'Fastoosh | We put brands in motion',
  'twitterDescription', 'Motion design, interface animation, websites and After Effects tools. Ten years of experience, working remotely with teams everywhere.'
)
WHERE key = 'seo:home' AND jsonb_typeof(value) = 'object'
RETURNING value->>'title' AS title, value->>'description' AS description;
