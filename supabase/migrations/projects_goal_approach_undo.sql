-- Puts the texts and translations back as they were before
-- projects_goal_approach.sql. Edits made to them since then are lost.

BEGIN;

UPDATE projects p SET description = b.description, goal = b.goal, approach = b.approach, outcome = b.outcome
FROM projects_goal_approach_backup b WHERE p.id = b.id;
UPDATE kv_store_e07959ec k SET value = b.value FROM translations_goal_approach_backup b WHERE k.key = b.key;

DROP TABLE projects_goal_approach_backup;
DROP TABLE translations_goal_approach_backup;

COMMIT;
