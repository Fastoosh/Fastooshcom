-- Removes the editable card lines added by tool_card_notes.sql.
-- Put the previous site version back first: the new admin form saves this column.

BEGIN;

UPDATE kv_store_e07959ec k SET value = to_jsonb((
  SELECT jsonb_object_agg(e.key, CASE WHEN jsonb_typeof(e.value) = 'object' THEN e.value - 'cardNotes' ELSE e.value END)
  FROM jsonb_each((k.value #>> '{}')::jsonb) e
)::text)
WHERE k.key IN ('translations:fr:tools', 'translations:ar:tools');

ALTER TABLE tools DROP COLUMN IF EXISTS card_notes;

COMMIT;

NOTIFY pgrst, 'reload schema';
