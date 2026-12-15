-- Corrects the project texts: removes results and client reactions nobody can
-- back up, fixes wrong facts and video lengths, shortens the descriptions, and
-- fills in missing clients. Run once in the Supabase SQL editor.
-- The previous texts are saved first; projects_text_fix_undo.sql restores them.

BEGIN;

-- Backups (not readable with the site's public key).
CREATE TABLE projects_text_backup AS
  SELECT id, title, slug, year, client, description, goal, approach, outcome, tags, deliverables FROM projects;
ALTER TABLE projects_text_backup ENABLE ROW LEVEL SECURITY;
CREATE TABLE project_translations_backup AS
  SELECT key, value FROM kv_store_e07959ec WHERE key IN ('translations:ar:projects', 'translations:fr:projects');
ALTER TABLE project_translations_backup ENABLE ROW LEVEL SECURITY;

-- General Electric
UPDATE projects SET
  description = 'Motion design film presenting General Electric''s medical imaging and diagnostic solutions. It shows how the scanners work and what they change for patients.',
  approach = 'We used 3D modelling and motion graphics in Cinema 4D and After Effects to show the scanner, its technology and its key figures clearly.',
  outcome = 'A 2:07 film that presents the scanner''s features, key figures and patient benefits in one clear story.',
  deliverables = array_replace(deliverables, '90-second hero video', '2:07 main video')
WHERE id = '2d809d36-5710-41f4-b208-f407e95d487d';

-- OPALINK
UPDATE projects SET
  description = 'A promotional video for the OPALINK app and its key features. It shows how the app helps people share moments and stay close to loved ones, wherever they are.',
  outcome = 'A 58-second promotional video that presents the app''s main features and the idea behind it: staying close despite the distance.'
WHERE id = '1ac4fd28-37ab-4dd4-8f86-de28666a6444';

-- Gartner
UPDATE projects SET
  description = 'Over 20 motion graphics for Gartner''s Symposium IT expo, delivered in 24 hours. The animations covered the event''s on-screen content, from practical information to key messages.',
  outcome = 'More than 20 animations delivered within the 24-hour deadline, ready for the event''s screens.'
WHERE id = '83954f2b-11f7-459c-bfd1-71895b51d779';

-- Grapevine Icons
UPDATE projects SET
  description = 'A collection of 11 motion icons for digital interfaces. Each one is a 5-second loop with fluid 3D transitions and a clean, data-driven look.',
  outcome = 'A library of 11 landscape motion icons, ready to use in apps and websites.'
WHERE id = '75d1f93e-07a9-4da8-820c-3a235eb2efe9';

-- Morocco Berry Conference 2026
UPDATE projects SET
  description = 'Motion design and video for the Morocco Berry Conference 2026. The project includes the main film, session and roundtable videos, vertical speaker videos and a square teaser for social media.',
  goal = 'The conference needed to announce its 2026 edition and present its programme and speakers, on event screens and on social media.',
  approach = 'We built one visual style and applied it to every format: the main film, the session and roundtable videos, the vertical speaker videos and the square teaser.',
  outcome = 'A complete set of videos in one consistent style, covering the conference''s promotion, programme and speakers.',
  deliverables = ARRAY['1:05 main film', 'Session and roundtable videos', 'Vertical speaker videos', 'Square social media teaser']::text[]
WHERE id = 'd540e8b8-3b35-4cc8-9a96-9806eb96d19c';

-- Terroir du Maroc
UPDATE projects SET
  description = 'Promotional videos for Terroir du Maroc''s marketplace app, in French and Arabic. They present its key features and how it connects people with authentic Moroccan products.',
  outcome = 'Two videos of about one minute each, one in French and one in Arabic, presenting the app and its key features.'
WHERE id = '39af3a0f-8c70-4ee0-a0d0-848ece0cd405';

-- AFD - AEP NORD III Project - Experts
UPDATE projects SET
  description = 'A film about the people who made the AEP NORD III water project possible. In interviews, ONEE experts, the Communal President and social advisors explain how they won community support for the land the new installations needed.',
  outcome = 'A 2:48 film that explains how the project secured community support, told by the people involved.'
WHERE id = 'fd8a7760-610d-4a06-b7b5-231136107703';

-- JTI - N&WA 
UPDATE projects SET
  description = 'Motion design video for the first anniversary of JTI''s N&WA cluster. It celebrates a culture of opportunity: internal mobility, personal career development and an inclusive workplace.',
  outcome = 'A one-minute film that presents the cluster''s values and career opportunities in colourful motion design.',
  deliverables = array_replace(deliverables, '90-second Anniversary Motion Video', '1-minute anniversary motion video')
WHERE id = 'c81f26b3-a307-4342-add3-cc465f0d47ec';

-- Careem
UPDATE projects SET
  description = 'Video editing and production for Careem''s marketing campaigns in Morocco. The videos speak to local audiences in French and Arabic, mostly in short vertical formats.',
  outcome = 'More than 40 videos for Careem''s campaigns in Morocco, in vertical, square and landscape formats.'
WHERE id = '4f1d6749-9e53-4850-b0e0-b0d87102e52c';

-- Nestlé
UPDATE projects SET
  description = 'Motion design for Nestlé''s social media campaigns in Morocco. We animated content for the Fitness and Nesquik brands, mostly in short square formats.',
  outcome = 'More than 30 videos for Nestlé''s campaigns in Morocco, most of them under 15 seconds and made for social media.'
WHERE id = 'f0ac20b8-4881-4229-8e49-dd8632f1f2d1';

-- Vadela
UPDATE projects SET
  description = 'Seven years of motion design with Vadela. We turn the agency''s brand, and its clients'' messages, into animated content.',
  outcome = 'A seven-year collaboration, with animated content for Vadela''s own brand and for its clients.'
WHERE id = '0fb660d8-a29f-420f-bd90-e20a1d36450a';

-- VEDI-X
UPDATE projects SET
  description = 'Motion design video for VEDI-X, a B2B trading platform. It explains the platform''s features and benefits to a professional audience.',
  outcome = 'A 1:32 explainer video that presents the platform''s main features and benefits.'
WHERE id = '7c9e516b-3876-42ec-9ec0-3a3bcd770e1f';

-- Morocco Tomato Conference 2026
UPDATE projects SET
  description = 'Motion design and original music for the Morocco Tomato Conference 2026. The opening mixes on-location footage with trail animations, and the same visual style runs through the whole project.',
  outcome = 'A main film with its own original score, plus session, panel and vertical speaker videos in the same style.'
WHERE id = '37dee5dc-f3cd-4fe6-b9d4-0ff171fa58e4';

-- AEP NORD III Project
UPDATE projects SET
  description = 'Full post-production for AFD''s film about the AEP NORD III project. The film shows how the project brought water to communities in Morocco''s Rif region. We handled video selection, transcription, on-screen graphics, intro and outro, audio mixing and sound design.',
  outcome = 'A 3:40 film that tells the story of the project and the communities it serves.'
WHERE id = '26465c76-42c8-4f7d-8840-8c1a762e658a';

-- NOVACIM
UPDATE projects SET
  description = 'A video series for the cement brand NOVACIM. The films present the quality of its cement, its standards and its production process, and pay tribute to construction workers.',
  outcome = 'A series of videos, from 43 seconds to just over five minutes, about the product, the production process and the people behind it.'
WHERE id = 'c36eca8e-0815-4d1c-98f8-328eff662c5a';

-- Upshift - UNICEF
UPDATE projects SET
  description = 'Motion design film for UNICEF''s Upshift program. It follows a young entrepreneur from a difficult background to launching her own business.',
  outcome = 'A 2:07 animated film that shows what the Upshift program makes possible, through one entrepreneur''s story.',
  deliverables = array_replace(deliverables, 'Hero Explainer Video (approx. 90 seconds)', 'Main explainer video (2:07)')
WHERE id = '5fc7ba7c-48d1-4be4-8c64-758d40055cb8';

-- Morocco Berry Conference 2023
UPDATE projects SET
  title = 'Morocco Berry Conference 2023',
  slug = 'morocco-berry-conference-2023',
  year = 2023,
  description = 'Promotional video for the Morocco Berry Conference 2023, animated at 12 frames per second. The style gives the characters and transitions a lively, handcrafted feel.',
  goal = 'Green Smile needed a fresh, engaging promotional video for the 2023 Morocco Berry Conference, as part of our yearly collaboration.',
  outcome = 'A 1:12 promotional video, plus speaker videos and on-screen animations for the event.'
WHERE id = 'f2e03c59-386b-4f24-b54e-a38a548c1968';

-- Morocco Berry Conference 2024
UPDATE projects SET
  title = 'Morocco Berry Conference 2024',
  slug = 'morocco-berry-conference-2024',
  description = 'Motion design for the Morocco Berry Conference 2024: a main promotional video, vertical speaker videos and on-screen clips for the event.',
  goal = 'The Morocco Berry Conference needed one visual style for its 2024 edition: a main video to set the tone, speaker videos and on-screen clips for the event.',
  outcome = 'A main video, speaker videos and on-screen clips in one consistent style, for social media and for the event''s screens.',
  client = COALESCE(NULLIF(trim(client), ''), 'Green Smile')
WHERE id = '68e792e3-42d1-4e64-86a1-098f3ad69be4';

-- Morocco Berry Conference 2025
UPDATE projects SET
  description = 'Motion design for the Morocco Berry Conference 2025, our fourth year in a row with the event. The videos invite berry professionals to meet, network and work together.',
  goal = 'The Morocco Berry Conference needed a strong visual identity for its 2025 edition, to attract berry professionals from Morocco and abroad.',
  outcome = 'A main film, plus session, speaker and on-screen videos in one consistent style.',
  deliverables = array_replace(deliverables, '90-second Conference Opener', '54-second main film')
WHERE id = '395176d8-a534-46b1-ae29-7e86a54c1315';

-- COP 22 - Surfin project
UPDATE projects SET
  description = 'Video presenting an indoor surf club project at COP22 in Marrakech. It opens with the effects of climate change and pollution, then shows global efforts to protect the planet and ends with a first look at the surf club as a 3D model.',
  outcome = 'A 2:39 film that places the surf club project within the wider story of climate action.'
WHERE id = '1fe918ee-84ac-44e4-ab24-8d0ac3a3ef48';

-- Bidaya Tea Series
UPDATE projects SET
  title = 'Bidaya Tea Series',
  description = 'An animated video series for the Bidaya project incubator. Each film explains one stage of starting a business in clear, simple steps.',
  outcome = 'Four animated videos that take viewers through the stages of founding a business.'
WHERE id = '902ad158-679d-476a-827d-8cc2e4f88c46';

-- 3D World
UPDATE projects SET
  goal = 'An internal studio project: build a playful 3D world full of funny, looping characters.',
  outcome = 'A 1:02 main video and eight short character loops, created as an internal studio project.',
  deliverables = array_replace(deliverables, 'Seamless 3D Loop Animation (15-sec)', '1:02 main 3D animation')
WHERE id = '476ac13f-cc80-430c-ac8b-1fbfac570c25';

-- CDG CAPITAL - MOROCCO
UPDATE projects SET
  description = 'A series of motion design videos for CDG Capital''s internal communication. They turn complex financial concepts and internal strategies into clear, engaging content.',
  outcome = 'Four animated videos that explain financial concepts and internal strategy to employees.'
WHERE id = 'bbdd41c5-7aa3-4a57-acca-455083c68e5c';

-- OpenSesame
UPDATE projects SET
  description = 'Motion design campaign for OpenSesame, an e-learning platform. The videos present its wide range of courses and how easy it is to use.',
  goal = 'OpenSesame, through Vadela, needed to present its large course library and its simple interface to potential learners.',
  outcome = 'Three animated videos, from 1:23 to 2:32, presenting the courses and the platform.'
WHERE id = 'c74c8d3c-33bc-4d60-8340-841d305878ce';

-- ESCA ECOLE DE MANAGEMENT
UPDATE projects SET
  description = 'Videos for ESCA École de Management''s move to its new campus in Casablanca''s CFC district. They follow the school from the run-up to the move to the new facilities.',
  outcome = 'Two films, 1:06 and 1:35 long, about the move and the new campus.'
WHERE id = '5f1b3f9b-9c2e-441c-9d4b-b1f2ed5a3e29';

-- BIC
UPDATE projects SET
  description = 'BIC''s yearly report turned into motion design, with the year''s data told as one clear story.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = '255ab66b-8dec-4f44-a336-1b45ba6dd4d5';

-- Total
UPDATE projects SET
  description = 'Animated annual marketing report for Total. Motion design turns the year''s statistics into clear visuals, across a main film and four further videos.',
  goal = 'Total wanted to present its annual marketing report as video, so the year''s statistics would be easier to follow.',
  approach = 'We animated the report''s statistics and key messages, and kept one visual style across all five videos.',
  outcome = 'Five videos that present the annual marketing report in motion design.',
  tags = ARRAY['Motion Design', 'Data Visualization', 'Corporate Report', 'Infographics']::text[],
  deliverables = ARRAY['2:51 main video', 'Four further videos (0:59 to 2:35)']::text[],
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = 'b5e79c4c-c660-4008-b391-688d1b9cd8ff';

-- CDM
UPDATE projects SET
  description = 'Motion design video for Crédit du Maroc''s mobile app. It presents the app''s key features by animating its real interface.',
  goal = 'Crédit du Maroc, then a subsidiary of Crédit Agricole, needed a clear and dynamic video to present the features of its mobile app.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = '1eef8083-48e0-4a4d-8f61-a033d899a334';

-- EBC 2027
UPDATE projects SET
  description = 'Visual identity and motion design for EBC 2027, with a 70-second main video and a square banner.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = '6db4dcab-32c6-4257-a1bf-528ad6b23e8d';

-- Proxley Icons and Logo
UPDATE projects SET
  description = '3D motion design for Proxley: an animated logo and a set of 3D icons.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = '1a09bac9-6f19-4bca-adc9-ff63b5134a30';

-- TBIBCOM
UPDATE projects SET
  description = 'Motion design videos for TBIBCOM that explain medical procedures in clear, simple visuals.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = '9238077d-2417-40a9-972c-fcd10eca83e1';

-- MPOX
UPDATE projects SET
  description = 'Two motion design videos about MPOX that make key health information easy to understand.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = 'a718deec-b62e-477e-8aec-9894868c905a';

-- Carrefour jeunesse
UPDATE projects SET
  description = 'Three educational motion design videos for Carrefour Jeunesse, about parental guidance, self-worth and healthy online schooling.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = 'c74fd4bd-01e2-4d55-b04b-20e266c3225a';

-- Elancyl
UPDATE projects SET
  description = 'Motion design videos for Elancyl''s connected anti-cellulite device, made for digital platforms.',
  goal = 'Elancyl needed videos to present its connected anti-cellulite device while keeping the brand''s premium look.',
  outcome = 'Four 10-second clips and a 40-second square video, ready for digital campaigns.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = '63691f4b-d71f-4252-aea6-5156a88a3cd1';

-- LG
UPDATE projects SET
  description = 'Motion design for LG: a 24-second brand film and eight 10-second videos for social media, each in landscape and square.',
  outcome = '18 videos in total: the 24-second brand film and eight 10-second videos, each in landscape and square.',
  client = COALESCE(NULLIF(trim(client), ''), 'Vadela')
WHERE id = '85072cce-98ff-4a62-a1ed-c00d4585bab0';

-- Drop the translations of the fields changed above, so the old claims don't
-- stay online in Arabic. "Translate Missing" in the admin then redoes them.
DO $$
DECLARE
  k text;
  doc jsonb;
  item record;
  field text;
BEGIN
  FOREACH k IN ARRAY ARRAY['translations:ar:projects', 'translations:fr:projects'] LOOP
    -- Stored as JSON text inside a jsonb string.
    SELECT (value #>> '{}')::jsonb INTO doc FROM kv_store_e07959ec WHERE key = k;
    CONTINUE WHEN doc IS NULL;
    FOR item IN SELECT * FROM (VALUES
      ('2d809d36-5710-41f4-b208-f407e95d487d', ARRAY['description', 'approach', 'outcome', 'deliverables']),
      ('1ac4fd28-37ab-4dd4-8f86-de28666a6444', ARRAY['description', 'outcome']),
      ('83954f2b-11f7-459c-bfd1-71895b51d779', ARRAY['description', 'outcome']),
      ('75d1f93e-07a9-4da8-820c-3a235eb2efe9', ARRAY['description', 'outcome']),
      ('d540e8b8-3b35-4cc8-9a96-9806eb96d19c', ARRAY['description', 'goal', 'approach', 'outcome', 'deliverables']),
      ('39af3a0f-8c70-4ee0-a0d0-848ece0cd405', ARRAY['description', 'outcome']),
      ('fd8a7760-610d-4a06-b7b5-231136107703', ARRAY['description', 'outcome']),
      ('c81f26b3-a307-4342-add3-cc465f0d47ec', ARRAY['description', 'outcome', 'deliverables']),
      ('4f1d6749-9e53-4850-b0e0-b0d87102e52c', ARRAY['description', 'outcome']),
      ('f0ac20b8-4881-4229-8e49-dd8632f1f2d1', ARRAY['description', 'outcome']),
      ('0fb660d8-a29f-420f-bd90-e20a1d36450a', ARRAY['description', 'outcome']),
      ('7c9e516b-3876-42ec-9ec0-3a3bcd770e1f', ARRAY['description', 'outcome']),
      ('37dee5dc-f3cd-4fe6-b9d4-0ff171fa58e4', ARRAY['description', 'outcome']),
      ('26465c76-42c8-4f7d-8840-8c1a762e658a', ARRAY['description', 'outcome']),
      ('c36eca8e-0815-4d1c-98f8-328eff662c5a', ARRAY['description', 'outcome']),
      ('5fc7ba7c-48d1-4be4-8c64-758d40055cb8', ARRAY['description', 'outcome', 'deliverables']),
      ('f2e03c59-386b-4f24-b54e-a38a548c1968', ARRAY['title', 'description', 'goal', 'outcome']),
      ('68e792e3-42d1-4e64-86a1-098f3ad69be4', ARRAY['title', 'description', 'goal', 'outcome']),
      ('395176d8-a534-46b1-ae29-7e86a54c1315', ARRAY['description', 'goal', 'outcome', 'deliverables']),
      ('1fe918ee-84ac-44e4-ab24-8d0ac3a3ef48', ARRAY['description', 'outcome']),
      ('902ad158-679d-476a-827d-8cc2e4f88c46', ARRAY['title', 'description', 'outcome']),
      ('476ac13f-cc80-430c-ac8b-1fbfac570c25', ARRAY['goal', 'outcome', 'deliverables']),
      ('bbdd41c5-7aa3-4a57-acca-455083c68e5c', ARRAY['description', 'outcome']),
      ('c74c8d3c-33bc-4d60-8340-841d305878ce', ARRAY['description', 'goal', 'outcome']),
      ('5f1b3f9b-9c2e-441c-9d4b-b1f2ed5a3e29', ARRAY['description', 'outcome']),
      ('255ab66b-8dec-4f44-a336-1b45ba6dd4d5', ARRAY['description']),
      ('b5e79c4c-c660-4008-b391-688d1b9cd8ff', ARRAY['description', 'goal', 'approach', 'outcome', 'deliverables']),
      ('1eef8083-48e0-4a4d-8f61-a033d899a334', ARRAY['description', 'goal']),
      ('6db4dcab-32c6-4257-a1bf-528ad6b23e8d', ARRAY['description']),
      ('1a09bac9-6f19-4bca-adc9-ff63b5134a30', ARRAY['description']),
      ('9238077d-2417-40a9-972c-fcd10eca83e1', ARRAY['description']),
      ('a718deec-b62e-477e-8aec-9894868c905a', ARRAY['description']),
      ('c74fd4bd-01e2-4d55-b04b-20e266c3225a', ARRAY['description']),
      ('63691f4b-d71f-4252-aea6-5156a88a3cd1', ARRAY['description', 'goal', 'outcome']),
      ('85072cce-98ff-4a62-a1ed-c00d4585bab0', ARRAY['description', 'outcome'])
    ) AS v(id, fields) LOOP
      FOREACH field IN ARRAY item.fields LOOP
        doc := doc #- ARRAY[item.id, field];
      END LOOP;
    END LOOP;
    UPDATE kv_store_e07959ec SET value = to_jsonb(doc::text) WHERE key = k;
  END LOOP;
END $$;

COMMIT;
