-- Credits projects to the agency they were made with, so the site shows
-- "with Technocratie" or "with BlueLions".
-- Run once in the Supabase SQL editor; agency_credits_undo.sql reverts it.

BEGIN;

-- Backup (not readable with the site's public key).
CREATE TABLE projects_agency_backup AS SELECT id, client FROM projects;
ALTER TABLE projects_agency_backup ENABLE ROW LEVEL SECURITY;

UPDATE projects SET client = 'Technocratie' WHERE slug IN
  ('cdm', 'elancyl', 'lg', 'total', 'nestle', 'bic', 'carrefour-jeunesse', 'mpox',
   'terroir-du-maroc', 'cdg-capital-morocco');
UPDATE projects SET client = 'BlueLions' WHERE slug IN ('jti-nwa', 'novacim');

COMMIT;

-- Shows the result (12 projects expected).
SELECT title, client FROM projects WHERE client IN ('Technocratie', 'BlueLions') ORDER BY client, order_index;
