-- Fastoosh Data Automator page: texts, features, FAQs and images for version 2.5,
-- in English, French and Arabic. Prices, plans and download links do not change.
-- It also removes the old hidden Lemon Squeezy links.
-- Run once in the Supabase SQL editor. The previous values are saved first;
-- tool_automator_25_undo.sql restores them.

BEGIN;

-- Backups (not readable with the site's public key).
CREATE TABLE tool_automator_25_backup AS
  SELECT 'tool' AS kind, id::text AS key, to_jsonb(t) AS value FROM tools t WHERE id = 'f908466c-b8c3-4de4-8d52-d99bd4f1523f'
  UNION ALL
  SELECT 'version', id::text, to_jsonb(v) FROM tool_versions v
  UNION ALL
  SELECT 'translation', key, value::jsonb FROM kv_store_e07959ec WHERE key IN ('translations:fr:tools', 'translations:ar:tools');
ALTER TABLE tool_automator_25_backup ENABLE ROW LEVEL SECURITY;

-- Stops here, with nothing changed, if the page is not as expected.
DO $$
BEGIN
  IF (SELECT count(*) FROM tool_automator_25_backup b, jsonb_array_elements(b.value -> 'rich_features') f
      WHERE b.kind = 'tool' AND f ->> 'id' IN ('feat-1776867584692', 'feat-1776868317453', 'feat-1776868339028', 'feat-1776868373913', 'feat-1776868396054', 'feat-1776868405081', 'feat-1776868474711', 'feat-1776868485296', 'feat-1776868577173', 'feat-1776868600075', 'feat-1776868722616', 'feat-1776868747298', 'feat-1776868768120', 'feat-1776868802948', 'feat-1776868820350', 'feat-1776868846876', 'feat-1776868864814', 'feat-1780257758119', 'feat-1780257781895', 'feat-1780258878862')) <> 20 THEN
    RAISE EXCEPTION 'The features of this tool have changed since this file was written. Nothing was updated.';
  END IF;
  IF (SELECT count(*) FROM tool_automator_25_backup WHERE kind = 'translation') <> 2 THEN
    RAISE EXCEPTION 'The French or Arabic texts were not found. Nothing was updated.';
  END IF;
END $$;

-- English page. The tagline, steps and requirements live inside "faqs"; the old demo video is removed.
UPDATE tools t SET
  description = $fx$Make one After Effects template and fill in a spreadsheet. You get one comp for every row, with its own text, photos and videos. Use Excel, CSV or JSON, and Google Sheets with Pro. Free for up to 10 rows per run.$fx$,
  image_url = 'https://www.fastoosh.com/tool-images/data-automator.jpg',
  rich_features = n.rich_features,
  faqs = n.faqs,
  updated_at = now()
FROM (
  SELECT r.* FROM tools o, LATERAL jsonb_populate_record(o, jsonb_build_object(
    'rich_features', $fx$[
 {
  "id": "feat-1776867584692",
  "title": "Excel, CSV and JSON files",
  "description": "Open a table saved on your computer. Apple Numbers, OpenDocument and TSV files work too.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868317453",
  "title": "Paste a table",
  "description": "Copy cells from Excel, Google Sheets or a web page and paste them into the panel.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868339028",
  "title": "Layers matched for you",
  "description": "Give a layer and a column the same name and they are linked. It works for text, photos and videos, even inside precomps.",
  "featured": true,
  "screenshots": [
   "https://www.fastoosh.com/tool-images/data-automator-matching.webp"
  ]
 },
 {
  "id": "feat-1776868373913",
  "title": "Up to 10 rows per run",
  "description": "Press Preview to build one comp for each row and look through them. There is no time limit.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868396054",
  "title": "Check before you build",
  "description": "See empty cells, missing files and layers without a column before anything is created.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868405081",
  "title": "Remove last run",
  "description": "Take the whole batch out of your project in one click. Ctrl+Z brings it back.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868474711",
  "title": "A spreadsheet made from your template",
  "description": "Get a table with one column for each layer. You only fill in the rows.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868485296",
  "title": "Fit and align text",
  "description": "Fit long text in its place, and keep it at the top, middle or bottom of its box.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868577173",
  "title": "Unlimited rows",
  "description": "Build one comp for every row of your table, in one go.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868600075",
  "title": "Send comps to the Render Queue",
  "description": "Press Generate to build the comps and queue them with your Output Module.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868722616",
  "title": "Google Sheets",
  "description": "Connect your account and work from a sheet your whole team can edit, private sheets included.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868747298",
  "title": "Watch renders rows by itself",
  "description": "Type “ready” in a row. After Effects renders it and writes “done” next to it. Several computers can share one Google Sheet.",
  "featured": true,
  "screenshots": [
   "https://www.fastoosh.com/tool-images/data-automator-watch.webp"
  ]
 },
 {
  "id": "feat-1776868768120",
  "title": "Colors and more from your data",
  "description": "Write a color such as #FF9D5C in a row and the comp uses it. It also works for size, position and opacity.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868802948",
  "title": "Operator view for a teammate",
  "description": "Send your setup to a teammate. They choose their folders and press Start. They see only what they need to render.",
  "featured": true,
  "screenshots": [
   "https://www.fastoosh.com/tool-images/data-automator-operator.webp"
  ]
 },
 {
  "id": "feat-1776868820350",
  "title": "Comp names from your columns",
  "description": "Name each comp and render from your data, for example the city and then the name.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868846876",
  "title": "Long text fits in every comp",
  "description": "Text that is too long gets smaller by itself, in the whole batch.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1776868864814",
  "title": "Open a shared link",
  "description": "Load an Excel or CSV file from OneDrive, SharePoint, Dropbox or Google Drive.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1780257758119",
  "title": "Save and load setups",
  "description": "Keep the data, matching and output of a job in one file, and open it again on any computer.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1780257781895",
  "title": "Queue comps without building again",
  "description": "Queue one comp, the comps you selected or the whole last run.",
  "featured": false,
  "screenshots": []
 },
 {
  "id": "feat-1780258878862",
  "title": "Choose how precomps are copied",
  "description": "Let the panel decide, copy every precomp, or reuse the same ones.",
  "featured": false,
  "screenshots": []
 }
]$fx$::jsonb,
    'faqs', $fx$[
 {
  "question": "📋",
  "answer": "[{\"title\":\"Data\",\"description\":\"Open an Excel, CSV or JSON file, or paste a table. Each row becomes one comp.\"},{\"title\":\"Match layers\",\"description\":\"Layers and columns with the same name are matched for you.\"},{\"title\":\"Output\",\"description\":\"Choose the comp names and the folder, then press Preview or Generate.\"}]"
 },
 {
  "question": "🖥️",
  "answer": "After Effects 2023 and later · Windows and macOS"
 },
 {
  "question": "🏷️",
  "answer": "Never copy a comp by hand again."
 }
]$fx$::jsonb
      || COALESCE((SELECT jsonb_agg(f) FROM jsonb_array_elements(to_jsonb(o) -> 'faqs') f WHERE f ->> 'question' IN ('🗂️', '🆓', '🔵', '💵', '🟣', '🎯')), '[]'::jsonb)
      || $fx$[
 {
  "question": "What is the difference between Free and Pro?",
  "answer": "Free builds up to 10 rows per run with Preview, for as long as you like. Pro has no row limit. It also sends comps to the Render Queue, reads Google Sheets, changes colors from your data and renders rows by itself with Watch."
 },
 {
  "question": "Is Pro a subscription?",
  "answer": "No. You pay once and keep it. Updates are free, including version 3."
 },
 {
  "question": "Do I need to know how to code?",
  "answer": "No. If you can fill in a spreadsheet and name a layer, you can use it."
 },
 {
  "question": "Which files can it read?",
  "answer": "Excel, CSV, TSV, JSON, Apple Numbers and OpenDocument files, or a table you paste. Pro also reads Google Sheets, and Excel or CSV files shared from OneDrive, SharePoint, Dropbox or Google Drive."
 },
 {
  "question": "Does it work with precomps?",
  "answer": "Yes. It finds text, photos and videos inside precomps too."
 },
 {
  "question": "Which versions of After Effects?",
  "answer": "After Effects 2023 and later, on Windows and Mac."
 },
 {
  "question": "How many computers can I use?",
  "answer": "One license is for one seat. To change computers, deactivate the old one in the panel, then activate the new one."
 },
 {
  "question": "How do I install it?",
  "answer": "Open the .zxp file with a ZXP installer, then restart After Effects. The user guide shows each step."
 },
 {
  "question": "Where is my license key?",
  "answer": "We send it by email after you buy Pro. It is also in your account on fastoosh.com."
 }
]$fx$::jsonb
  )) r WHERE o.id = 'f908466c-b8c3-4de4-8d52-d99bd4f1523f'
) n
WHERE t.id = n.id;

-- Plans: takes out the three deleted features, and every old Lemon Squeezy link.
UPDATE tool_versions v SET features = n.features
FROM (
  SELECT r.id, r.features FROM tool_versions o, LATERAL jsonb_populate_record(o, jsonb_build_object('features', (
    SELECT jsonb_agg(regexp_replace(f, '\|https?://[^|]*lemonsqueezy[^|]*', '|') ORDER BY i)
    FROM jsonb_array_elements_text(to_jsonb(o) -> 'features') WITH ORDINALITY AS x(f, i)
    WHERE NOT (f LIKE '%feat-1780259592889' OR f LIKE '%feat-1780259653722' OR f LIKE '%feat-1780259708546')
  ))) r WHERE jsonb_typeof(to_jsonb(o) -> 'features') = 'array'
) n
WHERE v.id = n.id AND to_jsonb(v.features) <> to_jsonb(n.features) AND n.features IS NOT NULL;

-- French and Arabic pages.
UPDATE kv_store_e07959ec SET value = to_jsonb(((value #>> '{}')::jsonb || jsonb_build_object('f908466c-b8c3-4de4-8d52-d99bd4f1523f', $fx${
 "name": "Fastoosh Data Automator",
 "tagline": "Ne copiez plus jamais une composition à la main.",
 "description": "Créez un seul modèle After Effects et remplissez un tableur. Vous obtenez une composition par ligne, avec ses propres textes, photos et vidéos. Fonctionne avec Excel, CSV ou JSON, et avec Google Sheets en Pro. Gratuit jusqu’à 10 lignes par lancement.",
 "systemRequirements": "After Effects 2023 et versions suivantes · Windows et macOS",
 "howItWorks": [
  {
   "title": "Données (Data)",
   "description": "Ouvrez un fichier Excel, CSV ou JSON, ou collez un tableau. Chaque ligne devient une composition."
  },
  {
   "title": "Calques (Match layers)",
   "description": "Les calques et les colonnes qui portent le même nom sont associés pour vous."
  },
  {
   "title": "Sortie (Output)",
   "description": "Choisissez les noms des compositions et le dossier, puis cliquez sur Preview ou Generate."
  }
 ],
 "faqs": [
  {
   "question": "Quelle est la différence entre Free et Pro ?",
   "answer": "Free crée jusqu’à 10 lignes par lancement avec Preview, sans limite de temps. Pro n’a pas de limite de lignes. Il ajoute aussi les compositions à la file d’attente de rendu, lit Google Sheets, change les couleurs à partir de vos données et lance les rendus tout seul avec Watch."
  },
  {
   "question": "Pro est-il un abonnement ?",
   "answer": "Non. Vous payez une fois et vous le gardez. Les mises à jour sont gratuites, y compris la version 3."
  },
  {
   "question": "Dois-je savoir coder ?",
   "answer": "Non. Si vous savez remplir un tableur et nommer un calque, vous pouvez l’utiliser."
  },
  {
   "question": "Quels fichiers peut-il lire ?",
   "answer": "Les fichiers Excel, CSV, TSV, JSON, Apple Numbers et OpenDocument, ou un tableau que vous collez. Pro lit aussi Google Sheets, ainsi que les fichiers Excel ou CSV partagés depuis OneDrive, SharePoint, Dropbox ou Google Drive."
  },
  {
   "question": "Fonctionne-t-il avec les précompositions ?",
   "answer": "Oui. Il trouve aussi les textes, photos et vidéos placés dans des précompositions."
  },
  {
   "question": "Avec quelles versions d’After Effects ?",
   "answer": "After Effects 2023 et versions suivantes, sur Windows et Mac."
  },
  {
   "question": "Sur combien d’ordinateurs puis-je l’utiliser ?",
   "answer": "Une licence correspond à un poste. Pour changer d’ordinateur, désactivez l’ancien dans le panneau, puis activez le nouveau."
  },
  {
   "question": "Comment l’installer ?",
   "answer": "Ouvrez le fichier .zxp avec un installateur ZXP, puis redémarrez After Effects. Le guide d’utilisation montre chaque étape."
  },
  {
   "question": "Où se trouve ma clé de licence ?",
   "answer": "Nous l’envoyons par e-mail après l’achat de Pro. Elle est aussi dans votre compte sur fastoosh.com."
  }
 ],
 "richFeatures": [
  {
   "title": "Fichiers Excel, CSV et JSON",
   "description": "Ouvrez un tableau enregistré sur votre ordinateur. Les fichiers Apple Numbers, OpenDocument et TSV fonctionnent aussi."
  },
  {
   "title": "Coller un tableau",
   "description": "Copiez des cellules depuis Excel, Google Sheets ou une page web et collez-les dans le panneau."
  },
  {
   "title": "Calques associés pour vous",
   "description": "Donnez le même nom à un calque et à une colonne, et ils sont liés. Cela marche pour les textes, les photos et les vidéos, même dans les précompositions."
  },
  {
   "title": "Jusqu’à 10 lignes par lancement",
   "description": "Cliquez sur Preview pour créer une composition par ligne et les parcourir. Il n’y a pas de limite de temps."
  },
  {
   "title": "Vérifier avant de créer",
   "description": "Voyez les cellules vides, les fichiers manquants et les calques sans colonne avant toute création."
  },
  {
   "title": "Supprimer le dernier lancement",
   "description": "Retirez tout le lot de votre projet en un clic. Ctrl+Z le fait revenir."
  },
  {
   "title": "Un tableur créé à partir de votre modèle",
   "description": "Obtenez un tableau avec une colonne par calque. Il ne vous reste qu’à remplir les lignes."
  },
  {
   "title": "Ajuster et aligner le texte",
   "description": "Faites tenir un texte long à sa place, et gardez-le en haut, au milieu ou en bas de son bloc."
  },
  {
   "title": "Lignes illimitées",
   "description": "Créez une composition pour chaque ligne de votre tableau, en une seule fois."
  },
  {
   "title": "Envoi vers la file d’attente de rendu",
   "description": "Cliquez sur Generate pour créer les compositions et les mettre en file d’attente avec votre module de sortie."
  },
  {
   "title": "Google Sheets",
   "description": "Connectez votre compte et travaillez depuis une feuille que toute l’équipe peut modifier, y compris les feuilles privées."
  },
  {
   "title": "Watch lance les rendus tout seul",
   "description": "Écrivez « ready » dans une ligne. After Effects fait le rendu et écrit « done » à côté. Plusieurs ordinateurs peuvent partager la même feuille Google Sheets."
  },
  {
   "title": "Couleurs et plus, depuis vos données",
   "description": "Écrivez une couleur comme #FF9D5C dans une ligne et la composition l’utilise. Cela marche aussi pour la taille, la position et l’opacité."
  },
  {
   "title": "Vue Operator pour un collègue",
   "description": "Envoyez votre configuration à un collègue. Il suffit de choisir les dossiers et de cliquer sur Start. Seul ce qui sert au rendu est affiché."
  },
  {
   "title": "Noms des compositions depuis vos colonnes",
   "description": "Nommez chaque composition et chaque rendu à partir de vos données, par exemple la ville puis le nom."
  },
  {
   "title": "Les textes longs tiennent partout",
   "description": "Un texte trop long se réduit tout seul, dans tout le lot."
  },
  {
   "title": "Ouvrir un lien partagé",
   "description": "Chargez un fichier Excel ou CSV depuis OneDrive, SharePoint, Dropbox ou Google Drive."
  },
  {
   "title": "Enregistrer et charger une configuration",
   "description": "Gardez les données, les associations et la sortie d’un travail dans un seul fichier, et rouvrez-le sur n’importe quel ordinateur."
  },
  {
   "title": "Mettre en file d’attente sans recréer",
   "description": "Ajoutez une composition, celles que vous avez sélectionnées ou tout le dernier lancement."
  },
  {
   "title": "Choisir comment copier les précompositions",
   "description": "Laissez le panneau décider, copiez chaque précomposition ou réutilisez les mêmes."
  }
 ],
 "versions": [
  {
   "versionType": "Gratuit"
  },
  {
   "featureLabel": "Toutes les fonctionnalités gratuites, plus :"
  }
 ]
}$fx$::jsonb))::text)
WHERE key = 'translations:fr:tools';
UPDATE kv_store_e07959ec SET value = to_jsonb(((value #>> '{}')::jsonb || jsonb_build_object('f908466c-b8c3-4de4-8d52-d99bd4f1523f', $fx${
 "name": "Fastoosh Data Automator",
 "tagline": "لا تنسخ أي تكوين يدويًا بعد اليوم.",
 "description": "أنشئ قالبًا واحدًا في After Effects واملأ جدول بيانات. ستحصل على تكوين لكل صف، بنصوصه وصوره وفيديوهاته الخاصة. يعمل مع Excel وCSV وJSON، ومع Google Sheets في نسخة Pro. مجاني حتى 10 صفوف في كل تشغيل.",
 "systemRequirements": "After Effects 2023 والإصدارات الأحدث · Windows وmacOS",
 "howItWorks": [
  {
   "title": "البيانات (Data)",
   "description": "افتح ملف Excel أو CSV أو JSON، أو الصق جدولًا. كل صف يصبح تكوينًا."
  },
  {
   "title": "مطابقة الطبقات (Match layers)",
   "description": "تُربط الطبقات والأعمدة التي تحمل الاسم نفسه تلقائيًا."
  },
  {
   "title": "الإخراج (Output)",
   "description": "اختر أسماء التكوينات والمجلد، ثم اضغط على Preview أو Generate."
  }
 ],
 "faqs": [
  {
   "question": "ما الفرق بين Free وPro؟",
   "answer": "تنشئ نسخة Free حتى 10 صفوف في كل تشغيل باستخدام Preview، دون حد زمني. نسخة Pro بلا حد لعدد الصفوف، كما ترسل التكوينات إلى قائمة التصيير، وتقرأ Google Sheets، وتغيّر الألوان من بياناتك، وتصيّر الصفوف تلقائيًا باستخدام Watch."
  },
  {
   "question": "هل Pro اشتراك؟",
   "answer": "لا. تدفع مرة واحدة وتحتفظ به. التحديثات مجانية، ومنها الإصدار 3."
  },
  {
   "question": "هل أحتاج إلى معرفة البرمجة؟",
   "answer": "لا. إذا كنت تستطيع ملء جدول بيانات وتسمية طبقة، فيمكنك استخدامه."
  },
  {
   "question": "ما الملفات التي يقرؤها؟",
   "answer": "ملفات Excel وCSV وTSV وJSON وApple Numbers وOpenDocument، أو جدول تلصقه. وتقرأ نسخة Pro أيضًا Google Sheets، وملفات Excel أو CSV المشتركة من OneDrive أو SharePoint أو Dropbox أو Google Drive."
  },
  {
   "question": "هل يعمل مع التكوينات المتداخلة (precomps)؟",
   "answer": "نعم. يجد النصوص والصور والفيديوهات داخل التكوينات المتداخلة أيضًا."
  },
  {
   "question": "ما إصدارات After Effects المدعومة؟",
   "answer": "After Effects 2023 والإصدارات الأحدث، على Windows وMac."
  },
  {
   "question": "على كم جهاز يمكنني استخدامه؟",
   "answer": "كل ترخيص مخصص لجهاز واحد. لتغيير الجهاز، ألغِ التفعيل على الجهاز القديم من اللوحة، ثم فعّل الجهاز الجديد."
  },
  {
   "question": "كيف أثبّته؟",
   "answer": "افتح ملف ‎.zxp ببرنامج لتثبيت ملفات ZXP، ثم أعد تشغيل After Effects. يوضح دليل الاستخدام كل خطوة."
  },
  {
   "question": "أين أجد مفتاح الترخيص؟",
   "answer": "نرسله إليك بالبريد الإلكتروني بعد شراء Pro، وتجده أيضًا في حسابك على fastoosh.com."
  }
 ],
 "richFeatures": [
  {
   "title": "ملفات Excel وCSV وJSON",
   "description": "افتح جدولًا محفوظًا على جهازك. تعمل أيضًا ملفات Apple Numbers وOpenDocument وTSV."
  },
  {
   "title": "لصق جدول",
   "description": "انسخ الخلايا من Excel أو Google Sheets أو صفحة ويب والصقها في اللوحة."
  },
  {
   "title": "مطابقة الطبقات تلقائيًا",
   "description": "أعطِ الطبقة والعمود الاسم نفسه فيرتبطان. يعمل ذلك مع النصوص والصور والفيديوهات، حتى داخل التكوينات المتداخلة."
  },
  {
   "title": "حتى 10 صفوف في كل تشغيل",
   "description": "اضغط على Preview لإنشاء تكوين لكل صف وتصفّحها. لا يوجد حد زمني."
  },
  {
   "title": "تحقّق قبل الإنشاء",
   "description": "اعرف الخلايا الفارغة والملفات المفقودة والطبقات التي ليس لها عمود قبل إنشاء أي شيء."
  },
  {
   "title": "حذف آخر تشغيل",
   "description": "أزل الدفعة كاملة من مشروعك بنقرة واحدة. وتعيدها Ctrl+Z."
  },
  {
   "title": "جدول بيانات من قالبك",
   "description": "احصل على جدول فيه عمود لكل طبقة، وما عليك إلا ملء الصفوف."
  },
  {
   "title": "ملاءمة النص ومحاذاته",
   "description": "اجعل النص الطويل يتسع في مكانه، وثبّته في أعلى مربعه أو وسطه أو أسفله."
  },
  {
   "title": "صفوف غير محدودة",
   "description": "أنشئ تكوينًا لكل صف في جدولك دفعة واحدة."
  },
  {
   "title": "إرسال التكوينات إلى قائمة التصيير",
   "description": "اضغط على Generate لإنشاء التكوينات وإضافتها إلى قائمة التصيير بوحدة الإخراج التي تختارها."
  },
  {
   "title": "Google Sheets",
   "description": "اربط حسابك واعمل من جدول يستطيع فريقك كله تعديله، بما في ذلك الجداول الخاصة."
  },
  {
   "title": "Watch يصيّر الصفوف تلقائيًا",
   "description": "اكتب «ready» في صف، فيصيّره After Effects ويكتب «done» بجانبه. يمكن لعدة أجهزة أن تتشارك جدول Google Sheets نفسه."
  },
  {
   "title": "الألوان وأكثر من بياناتك",
   "description": "اكتب لونًا مثل ‎#FF9D5C في صف فيستخدمه التكوين. يعمل ذلك أيضًا مع الحجم والموضع والشفافية."
  },
  {
   "title": "عرض Operator لزملائك",
   "description": "أرسل إعداداتك إلى زميل. يكفي اختيار المجلدات والضغط على Start، ولا يظهر إلا ما يلزم للتصيير."
  },
  {
   "title": "أسماء التكوينات من أعمدتك",
   "description": "سمِّ كل تكوين وكل ملف ناتج من بياناتك، مثل المدينة ثم الاسم."
  },
  {
   "title": "النص الطويل يتسع في كل تكوين",
   "description": "النص الأطول من اللازم يصغر تلقائيًا في الدفعة كلها."
  },
  {
   "title": "فتح رابط مشترك",
   "description": "حمّل ملف Excel أو CSV من OneDrive أو SharePoint أو Dropbox أو Google Drive."
  },
  {
   "title": "حفظ الإعدادات وتحميلها",
   "description": "احفظ بيانات العمل ومطابقته وإخراجه في ملف واحد، وافتحه من جديد على أي جهاز."
  },
  {
   "title": "إضافة إلى قائمة التصيير دون إعادة الإنشاء",
   "description": "أضف تكوينًا واحدًا، أو التكوينات التي حددتها، أو آخر تشغيل كاملًا."
  },
  {
   "title": "اختر طريقة نسخ التكوينات المتداخلة",
   "description": "دع اللوحة تقرر، أو انسخ كل التكوينات المتداخلة، أو أعد استخدام نفسها."
  }
 ],
 "versions": [
  {
   "versionType": "مجاني"
  },
  {
   "featureLabel": "كل ميزات النسخة المجانية، بالإضافة إلى:"
  }
 ]
}$fx$::jsonb))::text)
WHERE key = 'translations:ar:tools';

COMMIT;

-- Shows the result: 20 features, 2 languages.
SELECT (SELECT jsonb_array_length(to_jsonb(rich_features)) FROM tools WHERE id = 'f908466c-b8c3-4de4-8d52-d99bd4f1523f') AS features,
       (SELECT count(*) FROM kv_store_e07959ec WHERE key IN ('translations:fr:tools', 'translations:ar:tools') AND (value #>> '{}')::jsonb -> 'f908466c-b8c3-4de4-8d52-d99bd4f1523f' -> 'richFeatures' IS NOT NULL) AS languages;
