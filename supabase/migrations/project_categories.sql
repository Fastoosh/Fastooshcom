-- Lets a project be in several categories, and reviews the categories of every
-- project. The first category in each list is the main one.
-- Run once in the Supabase SQL editor. The previous values are saved first;
-- project_categories_undo.sql restores them.

BEGIN;

-- Backups (not readable with the site's public key).
CREATE TABLE project_categories_backup AS SELECT id, category FROM projects;
ALTER TABLE project_categories_backup ENABLE ROW LEVEL SECURITY;
CREATE TABLE category_names_backup AS
  SELECT 'setting' AS kind, key, value::jsonb AS value FROM site_settings WHERE key = 'projectCategories'
  UNION ALL
  SELECT 'translation', key, value::jsonb FROM kv_store_e07959ec WHERE key IN ('translations:fr:categories', 'translations:ar:categories');
ALTER TABLE category_names_backup ENABLE ROW LEVEL SECURITY;

-- `category` stays, and always holds the main category.
ALTER TABLE projects ADD COLUMN categories text[];
UPDATE projects SET categories = ARRAY[category] WHERE category <> '';

UPDATE projects p SET categories = c.list, category = c.list[1]
FROM (VALUES
  ('grapevine-icons',                  ARRAY['UI/UX Animation']),
  ('cdm',                              ARRAY['UI/UX Animation', 'Explainer Videos']),
  ('proxley-icons-and-logo',           ARRAY['UI/UX Animation']),
  ('general-electric',                 ARRAY['Motion Design', '3D Animation']),
  ('3d-world',                         ARRAY['3D Animation']),
  ('elancyl',                          ARRAY['Motion Design', 'Social Media']),
  ('opensesame',                       ARRAY['Motion Design', 'Explainer Videos']),
  ('gartner',                          ARRAY['Motion Design', 'Events']),
  ('lg',                               ARRAY['Motion Design', 'Social Media']),
  ('vedi-x',                           ARRAY['Motion Design', 'Explainer Videos']),
  ('upshift-unicef',                   ARRAY['Motion Design', 'Explainer Videos']),
  ('morocco-berry-conference-2026',    ARRAY['Motion Design', 'Events', 'Video Editing']),
  ('careem',                           ARRAY['Video Editing', 'Social Media']),
  ('total',                            ARRAY['Motion Design', 'Corporate Films']),
  ('jti-nwa',                          ARRAY['Motion Design', 'Corporate Films']),
  ('tbibcom',                          ARRAY['Motion Design', 'Explainer Videos']),
  ('morocco-tomato-conference-2026',   ARRAY['Motion Design', 'Events', 'Video Editing']),
  ('cdg-capital-morocco',              ARRAY['Motion Design', 'Explainer Videos', 'Corporate Films']),
  ('opalink',                          ARRAY['Video Editing', 'Motion Design']),
  ('nestle',                           ARRAY['Motion Design', 'Social Media', 'Video Editing']),
  ('mac-2026',                         ARRAY['Motion Design', 'Events', 'Video Editing']),
  ('bic',                              ARRAY['Motion Design', 'Corporate Films']),
  ('ebc-2027',                         ARRAY['Motion Design', 'Events']),
  ('carrefour-jeunesse',               ARRAY['Motion Design', 'Explainer Videos']),
  ('vadela',                           ARRAY['Motion Design', 'Social Media']),
  ('morocco-berry-conference-2025',    ARRAY['Motion Design', 'Events', 'Video Editing']),
  ('biadaya-tea-series',               ARRAY['Motion Design', 'Explainer Videos']),
  ('morocco-berry-conference-2024',    ARRAY['Motion Design', 'Events']),
  ('terroir-du-maroc',                 ARRAY['Video Editing', 'Explainer Videos']),
  ('afd-aep-nord-iii-project-experts', ARRAY['Video Editing', 'Corporate Films']),
  ('mpox',                             ARRAY['Motion Design', 'Explainer Videos']),
  ('morocco-berry-conference-2023',    ARRAY['Motion Design', 'Events']),
  ('novacim',                          ARRAY['Video Editing', 'Corporate Films']),
  ('cop-22-surfin-project',            ARRAY['Video Editing']),
  ('esca-ecole-de-management',         ARRAY['Video Editing', 'Corporate Films'])
) AS c(slug, list)
WHERE p.slug = c.slug;

-- The list offered in the admin.
UPDATE site_settings SET value = '["Motion Design","UI/UX Animation","3D Animation","Explainer Videos","Events","Social Media","Corporate Films","Video Editing"]'::jsonb
WHERE key = 'projectCategories';

-- Their French and Arabic names, added to the existing ones.
UPDATE kv_store_e07959ec SET value = to_jsonb(jsonb_set(
  (value #>> '{}')::jsonb, '{projectCategories}',
  COALESCE((value #>> '{}')::jsonb -> 'projectCategories', '{}'::jsonb) || '{"Explainer Videos":"Vidéos explicatives","Events":"Événements","Social Media":"Réseaux sociaux","Corporate Films":"Films d''entreprise"}'::jsonb
)::text)
WHERE key = 'translations:fr:categories';
UPDATE kv_store_e07959ec SET value = to_jsonb(jsonb_set(
  (value #>> '{}')::jsonb, '{projectCategories}',
  COALESCE((value #>> '{}')::jsonb -> 'projectCategories', '{}'::jsonb) || '{"Explainer Videos":"فيديوهات توضيحية","Events":"الفعاليات والمؤتمرات","Social Media":"وسائل التواصل الاجتماعي","Corporate Films":"أفلام الشركات"}'::jsonb
)::text)
WHERE key = 'translations:ar:categories';

COMMIT;

-- Makes the new column available to the site right away.
NOTIFY pgrst, 'reload schema';

-- Shows how many projects are in each category.
SELECT c AS category, count(*) AS projects FROM projects, unnest(categories) AS c GROUP BY c ORDER BY 2 DESC;
