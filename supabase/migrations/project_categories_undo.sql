-- Goes back to one category per project, as before project_categories.sql.
-- Category changes made since then are lost.

BEGIN;

UPDATE projects p SET category = b.category FROM project_categories_backup b WHERE p.id = b.id;
ALTER TABLE projects DROP COLUMN categories;

UPDATE site_settings s SET value = b.value FROM category_names_backup b WHERE b.kind = 'setting' AND s.key = b.key;
UPDATE kv_store_e07959ec k SET value = b.value FROM category_names_backup b WHERE b.kind = 'translation' AND k.key = b.key;

DROP TABLE project_categories_backup;
DROP TABLE category_names_backup;

COMMIT;

NOTIFY pgrst, 'reload schema';
