-- Puts back the home page's previous Google texts.
UPDATE kv_store_e07959ec k SET value = b.value FROM home_seo_backup_2026_12 b WHERE k.key = b.key
RETURNING k.value->>'title' AS title;
