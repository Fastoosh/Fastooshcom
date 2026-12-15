-- 1. General Electric: keeps only the deliverable that was really made.
-- 2. Removes the year of projects that were given 2026 by default when they
--    were imported. The site then shows no year; add the right one in the admin.
-- Run once in the Supabase SQL editor; project_years_unknown_undo.sql reverts it.

BEGIN;

-- Backup (not readable with the site's public key).
CREATE TABLE projects_years_backup AS SELECT id, year, deliverables FROM projects;
ALTER TABLE projects_years_backup ENABLE ROW LEVEL SECURITY;

UPDATE projects SET deliverables = ARRAY['2:07 main video']::text[] WHERE slug = 'general-electric';

UPDATE projects SET year = NULL WHERE year = 2026 AND slug IN
  ('cdm', 'elancyl', 'lg', 'total', 'nestle', 'bic', 'carrefour-jeunesse', 'mpox',
   'general-electric', 'gartner', 'opensesame', 'opalink', 'proxley-icons-and-logo', 'tbibcom');

COMMIT;

-- Shows the projects without a year (14 expected).
SELECT title, client, deliverables FROM projects WHERE year IS NULL ORDER BY order_index;
