-- Goes back to the texts, features and images from before tool_automator_25.sql.
-- Changes made to this tool since then are lost. Other tools' translations are kept.

BEGIN;

UPDATE tools t SET description = r.description, image_url = r.image_url, rich_features = r.rich_features, faqs = r.faqs, updated_at = now()
FROM tool_automator_25_backup b, LATERAL jsonb_populate_record(NULL::tools, b.value) r
WHERE b.kind = 'tool' AND t.id = r.id;

-- Saving in the admin gives the plans new ids, so they are matched by name.
UPDATE tool_versions v SET features = r.features
FROM tool_automator_25_backup b, LATERAL jsonb_populate_record(NULL::tool_versions, b.value) r
WHERE b.kind = 'version' AND v.tool_id = r.tool_id AND v.version_type = r.version_type;

UPDATE kv_store_e07959ec k SET value = to_jsonb(((k.value #>> '{}')::jsonb || jsonb_build_object('f908466c-b8c3-4de4-8d52-d99bd4f1523f', (b.value #>> '{}')::jsonb -> 'f908466c-b8c3-4de4-8d52-d99bd4f1523f'))::text)
FROM tool_automator_25_backup b WHERE b.kind = 'translation' AND k.key = b.key;

DROP TABLE tool_automator_25_backup;

COMMIT;
