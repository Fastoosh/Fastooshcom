-- Puts the order, the featured projects and the three texts back as they were
-- before showcase_product_motion.sql. Edits made to those since then are lost.

BEGIN;

UPDATE projects p SET order_index = b.order_index, featured = b.featured
FROM projects_showcase_backup b WHERE p.id = b.id;

UPDATE projects p SET
  title = b.title, category = b.category, tags = b.tags, description = b.description, goal = b.goal,
  approach = b.approach, outcome = b.outcome, deliverables = b.deliverables
FROM projects_showcase_backup b
WHERE p.id = b.id AND p.slug IN ('grapevine-icons', 'proxley-icons-and-logo', 'cdm');

DROP TABLE projects_showcase_backup;

COMMIT;
