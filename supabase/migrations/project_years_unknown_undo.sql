-- Puts the years and deliverables back as they were before
-- project_years_unknown.sql. Changes made to them since then are lost.

BEGIN;

UPDATE projects p SET year = b.year, deliverables = b.deliverables FROM projects_years_backup b WHERE p.id = b.id;
DROP TABLE projects_years_backup;

COMMIT;
