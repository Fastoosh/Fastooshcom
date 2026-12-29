-- Fastoosh Data Automator page: texts for version 2.6.1, in English, French and Arabic.
-- One new Free feature (colors), two Pro features and one FAQ answer change.
-- Prices, plans, pictures and download links do not change.
-- Run once, after the new .zxp and guide are online. The previous values are saved first;
-- tool_automator_261_undo.sql restores them.

BEGIN;

-- Backups (not readable with the site's public key).
CREATE TABLE tool_automator_261_backup AS
  SELECT 'tool' AS kind, id::text AS key, to_jsonb(t) AS value FROM tools t WHERE id = 'f908466c-b8c3-4de4-8d52-d99bd4f1523f'
  UNION ALL
  SELECT 'version', id::text, to_jsonb(v) FROM tool_versions v WHERE v.tool_id = 'f908466c-b8c3-4de4-8d52-d99bd4f1523f'
  UNION ALL
  SELECT 'translation', key, value::jsonb FROM kv_store_e07959ec WHERE key IN ('translations:fr:tools', 'translations:ar:tools');
ALTER TABLE tool_automator_261_backup ENABLE ROW LEVEL SECURITY;

-- Stops here, with nothing changed, if the page is not as expected.
DO $$
DECLARE f jsonb; q jsonb;
BEGIN
  SELECT value -> 'rich_features', value -> 'faqs' INTO f, q FROM tool_automator_261_backup WHERE kind = 'tool';
  IF f IS NULL OR jsonb_array_length(f) <> 20 OR f #>> '{9,id}' <> 'feat-1776868600075' OR f #>> '{12,id}' <> 'feat-1776868768120' THEN
    RAISE EXCEPTION 'The features of this tool have changed since this file was written. Nothing was updated.';
  END IF;
  IF q #>> '{5,question}' IS DISTINCT FROM $fx$What is the difference between Free and Pro?$fx$ THEN
    RAISE EXCEPTION 'The FAQ of this tool has changed since this file was written. Nothing was updated.';
  END IF;
  IF (SELECT count(*) FROM tool_automator_261_backup WHERE kind = 'version' AND value ->> 'version_type' = 'Free') <> 1 THEN
    RAISE EXCEPTION 'The Free plan was not found. Nothing was updated.';
  END IF;
  IF (SELECT count(*) FROM tool_automator_261_backup b, LATERAL (SELECT (b.value #>> '{}')::jsonb -> 'f908466c-b8c3-4de4-8d52-d99bd4f1523f' AS t) x
      WHERE b.kind = 'translation' AND jsonb_array_length(x.t -> 'richFeatures') = 20
        AND ((b.key = 'translations:fr:tools' AND x.t #>> '{richFeatures,12,title}' = $fx$Couleurs et plus, depuis vos données$fx$ AND x.t #>> '{faqs,0,question}' = $fx$Quelle est la différence entre Free et Pro ?$fx$)
          OR (b.key = 'translations:ar:tools' AND x.t #>> '{richFeatures,12,title}' = $fx$الألوان وأكثر من بياناتك$fx$ AND x.t #>> '{faqs,0,question}' = $fx$ما الفرق بين Free وPro؟$fx$))) <> 2 THEN
    RAISE EXCEPTION 'The French or Arabic texts are not as expected. Nothing was updated.';
  END IF;
END $$;

-- English page.
UPDATE tools t SET rich_features = r.rich_features, faqs = r.faqs, updated_at = now()
FROM tool_automator_261_backup b, LATERAL jsonb_populate_record(NULL::tools, b.value || jsonb_build_object(
  'rich_features', jsonb_insert(jsonb_set(jsonb_set(b.value -> 'rich_features', '{9}', (b.value #> '{rich_features,9}') || $fx${"description":"Press Generate to build the comps and queue them with your Output Module, or let them render right away, in batches."}$fx$::jsonb),
    '{12}', (b.value #> '{rich_features,12}') || $fx${"title":"Drive any property from your data","description":"Select a property in After Effects and link it to a column. It works for color, size, position and opacity."}$fx$::jsonb), '{3}', $fx${"id":"feat-1798542000261","title":"Colors from your table","description":"Write a color such as #FF9D5C in a row, and the color control with the same name in your template uses it.","featured":false,"screenshots":[]}$fx$::jsonb),
  'faqs', jsonb_set(b.value -> 'faqs', '{5,answer}', to_jsonb($fx$Free builds up to 10 rows per run with Preview, for as long as you like, with text, pictures and colors from your table. Pro has no row limit. It also sends comps to the Render Queue, reads Google Sheets, changes sizes, positions and opacity from your data and renders rows by itself with Watch.$fx$::text)))) r
WHERE b.kind = 'tool' AND t.id = r.id;

-- The new feature is in Free. Pro shows "All free features, plus:", so it is not repeated there.
UPDATE tool_versions v SET features = r.features
FROM tool_automator_261_backup b, LATERAL jsonb_populate_record(NULL::tool_versions, b.value || jsonb_build_object(
  'features', (b.value -> 'features') || jsonb_build_array('✅ feat-1798542000261'))) r
WHERE b.kind = 'version' AND r.version_type = 'Free' AND v.id = r.id;

-- French and Arabic pages. The texts follow the order of the English features.
UPDATE kv_store_e07959ec k SET value = to_jsonb((x.all_tools || jsonb_build_object('f908466c-b8c3-4de4-8d52-d99bd4f1523f', x.tool || jsonb_build_object(
  'richFeatures', jsonb_insert(jsonb_set(jsonb_set(x.tool -> 'richFeatures', '{9}', (x.tool #> '{richFeatures,9}') || $fx${"description":"Cliquez sur Generate pour créer les compositions et les mettre en file d’attente avec votre module de sortie, ou lancez leur rendu tout de suite, par lots."}$fx$::jsonb),
    '{12}', (x.tool #> '{richFeatures,12}') || $fx${"title":"Piloter n’importe quelle propriété","description":"Sélectionnez une propriété dans After Effects et liez-la à une colonne. Cela marche pour la couleur, la taille, la position et l’opacité."}$fx$::jsonb), '{3}', $fx${"title":"Couleurs depuis votre tableau","description":"Écrivez une couleur comme #FF9D5C dans une ligne, et le contrôle de couleur du même nom dans votre modèle l’utilise."}$fx$::jsonb),
  'faqs', jsonb_set(x.tool -> 'faqs', '{0,answer}', to_jsonb($fx$Free crée jusqu’à 10 lignes par lancement avec Preview, sans limite de temps, avec les textes, les images et les couleurs de votre tableau. Pro n’a pas de limite de lignes. Il ajoute aussi les compositions à la file d’attente de rendu, lit Google Sheets, change la taille, la position et l’opacité à partir de vos données et lance les rendus tout seul avec Watch.$fx$::text)))))::text)
FROM (SELECT key, (value #>> '{}')::jsonb AS all_tools, (value #>> '{}')::jsonb -> 'f908466c-b8c3-4de4-8d52-d99bd4f1523f' AS tool FROM kv_store_e07959ec) x
WHERE k.key = 'translations:fr:tools' AND x.key = k.key;

UPDATE kv_store_e07959ec k SET value = to_jsonb((x.all_tools || jsonb_build_object('f908466c-b8c3-4de4-8d52-d99bd4f1523f', x.tool || jsonb_build_object(
  'richFeatures', jsonb_insert(jsonb_set(jsonb_set(x.tool -> 'richFeatures', '{9}', (x.tool #> '{richFeatures,9}') || $fx${"description":"اضغط على Generate لإنشاء التكوينات وإضافتها إلى قائمة التصيير بوحدة الإخراج التي تختارها، أو صيّرها فورًا على دفعات."}$fx$::jsonb),
    '{12}', (x.tool #> '{richFeatures,12}') || $fx${"title":"تحكّم في أي خاصية من بياناتك","description":"حدد خاصية في After Effects واربطها بعمود. يعمل ذلك مع اللون والحجم والموضع والشفافية."}$fx$::jsonb), '{3}', $fx${"title":"ألوان من جدولك","description":"اكتب لونًا مثل ‎#FF9D5C في صف، فيستخدمه عنصر التحكم باللون الذي يحمل الاسم نفسه في قالبك."}$fx$::jsonb),
  'faqs', jsonb_set(x.tool -> 'faqs', '{0,answer}', to_jsonb($fx$تنشئ نسخة Free حتى 10 صفوف في كل تشغيل باستخدام Preview، دون حد زمني، بالنصوص والصور والألوان من جدولك. نسخة Pro بلا حد لعدد الصفوف، كما ترسل التكوينات إلى قائمة التصيير، وتقرأ Google Sheets، وتغيّر الحجم والموضع والشفافية من بياناتك، وتصيّر الصفوف تلقائيًا باستخدام Watch.$fx$::text)))))::text)
FROM (SELECT key, (value #>> '{}')::jsonb AS all_tools, (value #>> '{}')::jsonb -> 'f908466c-b8c3-4de4-8d52-d99bd4f1523f' AS tool FROM kv_store_e07959ec) x
WHERE k.key = 'translations:ar:tools' AND x.key = k.key;

COMMIT;

-- Shows the result: 21 features, 2 languages with 21 features.
SELECT (SELECT jsonb_array_length(to_jsonb(rich_features)) FROM tools WHERE id = 'f908466c-b8c3-4de4-8d52-d99bd4f1523f') AS features,
       (SELECT count(*) FROM kv_store_e07959ec WHERE key IN ('translations:fr:tools', 'translations:ar:tools') AND jsonb_array_length((value #>> '{}')::jsonb -> 'f908466c-b8c3-4de4-8d52-d99bd4f1523f' -> 'richFeatures') = 21) AS languages;
