-- Puts the clients back as they were before agency_credits.sql.
-- Client changes made since then are lost.

BEGIN;

UPDATE projects p SET client = b.client FROM projects_agency_backup b WHERE p.id = b.id;
DROP TABLE projects_agency_backup;

COMMIT;
