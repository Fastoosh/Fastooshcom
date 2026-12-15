-- Puts the product and interface motion work first, for visitors coming from a
-- motion designer application:
-- 1. New order on the Projects page.
-- 2. Six featured projects on the home page, shown in that same order.
-- 3. Factual texts for Grapevine, Proxley and the Crédit du Maroc app.
-- Page addresses stay the same. Run once in the Supabase SQL editor. The previous
-- values are saved first; showcase_product_motion_undo.sql restores them.

BEGIN;

-- Backup (not readable with the site's public key).
CREATE TABLE projects_showcase_backup AS
  SELECT id, order_index, featured, title, category, tags, description, goal, approach, outcome, deliverables FROM projects;
ALTER TABLE projects_showcase_backup ENABLE ROW LEVEL SECURITY;

-- Projects that aren't in the list keep their order, after these.
UPDATE projects SET order_index = order_index + 1000;
UPDATE projects p SET order_index = o.position - 1
FROM unnest(ARRAY[
  'grapevine-icons',
  'cdm',
  'proxley-icons-and-logo',
  'general-electric',
  '3d-world',
  'elancyl',
  'opensesame',
  'gartner',
  'lg',
  'vedi-x',
  'upshift-unicef',
  'morocco-berry-conference-2026',
  'careem',
  'total',
  'jti-nwa',
  'tbibcom',
  'morocco-tomato-conference-2026',
  'cdg-capital-morocco',
  'opalink',
  'nestle',
  'mac-2026',
  'bic',
  'ebc-2027',
  'carrefour-jeunesse',
  'vadela',
  'morocco-berry-conference-2025',
  'biadaya-tea-series',
  'morocco-berry-conference-2024',
  'terroir-du-maroc',
  'afd-aep-nord-iii-project-experts',
  'mpox',
  'morocco-berry-conference-2023',
  'novacim',
  'cop-22-surfin-project',
  'esca-ecole-de-management'
]) WITH ORDINALITY AS o(slug, position)
WHERE p.slug = o.slug;

UPDATE projects SET featured = slug IN (
  'grapevine-icons', 'cdm', 'proxley-icons-and-logo', 'general-electric', '3d-world', 'gartner'
);

-- Grapevine Icons
UPDATE projects SET
  tags = ARRAY['Lottie', 'UI/UX Animation', 'Animated Icons', 'Interface Design']::text[],
  description = 'Eleven animated Lottie icons for digital interfaces. Each one is a 5-second loop on a clear subject, such as data, payment, location, delivery or performance.',
  goal = 'The platform needed animated icons that make its subjects, from data analytics to delivery, easy to recognise at a glance.',
  approach = 'Each icon is built from simple shapes with one clear movement, then animated as a short loop in Lottie, a light format for apps and websites.',
  outcome = 'A set of 11 animated icons for apps and websites.',
  deliverables = ARRAY['11 animated Lottie icons', '5-second loops']::text[]
WHERE slug = 'grapevine-icons';

-- Proxley
UPDATE projects SET
  category = 'UI/UX Animation',
  tags = ARRAY['Lottie', 'UI/UX Animation', 'Animated Icons', 'Logo Animation']::text[],
  description = 'Lottie animations for Proxley: an animated logo and five icons. Gradients and folded shapes give the icons a sense of depth.',
  goal = 'Proxley needed an animated logo and icons that share one style.',
  approach = 'We animated the logo and each icon as a short 5-second piece in Lottie, using colour gradients and perspective to suggest volume.',
  outcome = 'An animated logo and five matching icons.',
  deliverables = ARRAY['Animated logo', '5 animated icons']::text[]
WHERE slug = 'proxley-icons-and-logo';

-- Crédit du Maroc, myCDM app
UPDATE projects SET
  title = 'Crédit du Maroc - myCDM app',
  approach = 'We animated the app''s real screens and used a magnifying glass to point out each feature, so viewers see exactly what they will find on their phone.',
  outcome = 'A 52-second film that presents the main features of the myCDM app.',
  deliverables = ARRAY['52-second app presentation film']::text[]
WHERE slug = 'cdm';

COMMIT;

-- Shows the first twelve projects in their new order.
SELECT order_index, title, category, featured FROM projects ORDER BY order_index LIMIT 12;
