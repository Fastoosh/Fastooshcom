-- Puts the featured projects and the MAC 2026 text back as they were before
-- home_featured_and_mac_2026.sql. Edits made to those since then are lost.

BEGIN;

UPDATE projects p SET featured = b.featured
FROM projects_featured_mac_backup b WHERE p.id = b.id;

UPDATE projects p SET
  title = b.title, client = b.client, description = b.description, goal = b.goal,
  approach = b.approach, outcome = b.outcome, deliverables = b.deliverables
FROM projects_featured_mac_backup b
WHERE p.id = b.id AND p.id = 'bcf12840-af68-44ac-87ee-a833e6fa822f';

DROP TABLE projects_featured_mac_backup;

COMMIT;
