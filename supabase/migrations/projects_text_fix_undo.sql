-- Puts the project texts and translations back as they were before
-- projects_text_fix.sql. Edits made to those fields since then are lost.

BEGIN;

-- Slugs are unique and two of them swapped, so free them first.
UPDATE projects p SET slug = p.id::text FROM projects_text_backup b WHERE p.id = b.id AND p.slug <> b.slug;

UPDATE projects p SET
  title = b.title, slug = b.slug, year = b.year, client = b.client, description = b.description,
  goal = b.goal, approach = b.approach, outcome = b.outcome, tags = b.tags, deliverables = b.deliverables
FROM projects_text_backup b WHERE p.id = b.id;

UPDATE kv_store_e07959ec k SET value = b.value FROM project_translations_backup b WHERE k.key = b.key;

DROP TABLE projects_text_backup;
DROP TABLE project_translations_backup;

COMMIT;
