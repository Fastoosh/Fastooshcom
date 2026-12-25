-- Makes the short lines on the animated tool cards editable in the admin
-- (Tools > a tool > "Lines on the animated cards"). It adds one new column and
-- fills it with the lines shown today, in English, French and Arabic.
-- Nothing else changes. Run in the Supabase SQL editor before the site update.
-- Running it again puts these first lines back. Undo: tool_card_notes_undo.sql.

BEGIN;

ALTER TABLE tools ADD COLUMN IF NOT EXISTS card_notes jsonb;

UPDATE tools SET card_notes = '{"paid":"Pay once · version 3 included","tool":"Free for up to 10 rows per run","free":"No card needed"}'::jsonb WHERE id = 'f908466c-b8c3-4de4-8d52-d99bd4f1523f';
UPDATE tools SET card_notes = '{"paid":"Pay once, keep it","tool":"Pay once, keep it"}'::jsonb WHERE id = 'c4eb2972-2bba-40cf-9b65-3bbd6529d676';

UPDATE kv_store_e07959ec k SET value = to_jsonb((d.doc || jsonb_build_object(
  'f908466c-b8c3-4de4-8d52-d99bd4f1523f', COALESCE(d.doc -> 'f908466c-b8c3-4de4-8d52-d99bd4f1523f', '{}'::jsonb) || jsonb_build_object('cardNotes', '{"paid":"Un seul paiement · version 3 incluse","tool":"Gratuit jusqu’à 10 lignes par lancement","free":"Sans carte bancaire"}'::jsonb),
  'c4eb2972-2bba-40cf-9b65-3bbd6529d676', COALESCE(d.doc -> 'c4eb2972-2bba-40cf-9b65-3bbd6529d676', '{}'::jsonb) || jsonb_build_object('cardNotes', '{"paid":"Un seul paiement, à vous pour toujours","tool":"Un seul paiement, à vous pour toujours"}'::jsonb)
))::text)
FROM (SELECT key, (value #>> '{}')::jsonb AS doc FROM kv_store_e07959ec WHERE key = 'translations:fr:tools') d
WHERE k.key = d.key;

UPDATE kv_store_e07959ec k SET value = to_jsonb((d.doc || jsonb_build_object(
  'f908466c-b8c3-4de4-8d52-d99bd4f1523f', COALESCE(d.doc -> 'f908466c-b8c3-4de4-8d52-d99bd4f1523f', '{}'::jsonb) || jsonb_build_object('cardNotes', '{"paid":"ادفع مرة واحدة · يشمل الإصدار 3","tool":"مجاني حتى 10 صفوف في كل تشغيل","free":"لا حاجة لبطاقة بنكية"}'::jsonb),
  'c4eb2972-2bba-40cf-9b65-3bbd6529d676', COALESCE(d.doc -> 'c4eb2972-2bba-40cf-9b65-3bbd6529d676', '{}'::jsonb) || jsonb_build_object('cardNotes', '{"paid":"ادفع مرة واحدة واحتفظ به","tool":"ادفع مرة واحدة واحتفظ به"}'::jsonb)
))::text)
FROM (SELECT key, (value #>> '{}')::jsonb AS doc FROM kv_store_e07959ec WHERE key = 'translations:ar:tools') d
WHERE k.key = d.key;

COMMIT;

-- Makes the new column available to the site right away.
NOTIFY pgrst, 'reload schema';

-- Shows the result: 2 tools with their lines.
SELECT name, card_notes FROM tools WHERE card_notes IS NOT NULL ORDER BY name;
