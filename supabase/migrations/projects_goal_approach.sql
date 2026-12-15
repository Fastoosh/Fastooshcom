-- Rewrites the Goal and Approach texts in simple, factual words, checked against
-- the videos. Descriptions and outcomes are changed only where they were wrong
-- or in the old style. Run once in the Supabase SQL editor. The previous texts
-- are saved first; projects_goal_approach_undo.sql restores them.

BEGIN;

-- Backups (not readable with the site's public key).
CREATE TABLE projects_goal_approach_backup AS
  SELECT id, description, goal, approach, outcome FROM projects;
ALTER TABLE projects_goal_approach_backup ENABLE ROW LEVEL SECURITY;
CREATE TABLE translations_goal_approach_backup AS
  SELECT key, value FROM kv_store_e07959ec WHERE key IN ('translations:ar:projects', 'translations:fr:projects');
ALTER TABLE translations_goal_approach_backup ENABLE ROW LEVEL SECURITY;

-- Crédit du Maroc - myCDM app
UPDATE projects SET
  goal = 'Crédit du Maroc, then a subsidiary of Crédit Agricole, needed a video to present the features of its mobile app.'
WHERE slug = 'cdm';

-- General Electric
UPDATE projects SET
  goal = 'General Electric needed a film to present its Revolution ACT scanner, with its key figures and what it brings to patients and medical teams.'
WHERE slug = 'general-electric';

-- 3D World
UPDATE projects SET
  description = 'A playful 3D world full of funny, looping characters. We made it in the studio, for ourselves, with Cinema 4D.',
  approach = 'We modelled simple objects, gave them eyes and a character of their own, then animated each one as a seamless loop in Cinema 4D.'
WHERE slug = '3d-world';

-- Elancyl
UPDATE projects SET
  description = 'Motion design videos for Elancyl''s body care range, made for digital platforms. They present its connected anti-cellulite device and a firming cream, and share food advice.',
  goal = 'Elancyl needed short videos to present its products online, in the brand''s green and natural style.',
  approach = 'In the short clips, the product''s shadow becomes a moving silhouette while the message appears beside it. The square video mixes food images with animated captions.'
WHERE slug = 'elancyl';

-- OpenSesame
UPDATE projects SET
  approach = 'One film is fully animated, with line drawings and orange shapes. The other two mix interviews with the team and animated graphics that illustrate what they say.',
  outcome = 'Three videos, from 1:23 to 2:32, presenting the courses and the platform.'
WHERE slug = 'opensesame';

-- Gartner
UPDATE projects SET
  goal = 'Gartner needed more than 20 animations for the screens of its Symposium IT expo, and they had to be ready within 24 hours.',
  approach = 'We used short texts, simple line icons and a few colours, so each message is quick to read on a screen and quick to produce. The animations cover the help desks, the event app, networking and Gartner''s services.'
WHERE slug = 'gartner';

-- LG
UPDATE projects SET
  description = 'Motion design for LG''s Hygiène Académie, a series of home hygiene tips. It includes a 24-second film and eight 10-second videos for social media, each in landscape and square.',
  goal = 'LG wanted to share home hygiene tips on social media and invite people to follow the series.',
  approach = 'The film uses animated type in LG''s white and magenta. Each short video opens with the series logo, then shows a question from the public over a filmed image.',
  outcome = '18 videos in total: the 24-second film and eight 10-second videos, each in landscape and square.'
WHERE slug = 'lg';

-- VEDI-X
UPDATE projects SET
  goal = 'VEDI-X needed a video to explain its platform to professionals, and how it helps companies manage currency risk in Morocco.',
  approach = 'We start with the context, the changes in Morocco''s exchange rules, then present the platform on screen. Short lists and simple icons sum up its features.'
WHERE slug = 'vedi-x';

-- Upshift - UNICEF
UPDATE projects SET
  goal = 'UNICEF needed a film to explain its Upshift program and the support it gives to young entrepreneurs.',
  approach = 'We tell the story through one character, in flat 2D animation with Arabic text. Icons and simple diagrams explain each step of the program.'
WHERE slug = 'upshift-unicef';

-- Careem
UPDATE projects SET
  goal = 'Careem needed videos for its campaigns in Morocco, in the languages people use there.',
  approach = 'We edited filmed scenes and added captions and graphics in Careem''s green. Most videos were made in vertical format, for phones.'
WHERE slug = 'careem';

-- JTI - N&WA
UPDATE projects SET
  goal = 'JTI wanted a short film to celebrate the first anniversary of its N&WA cluster and present its values to employees.',
  approach = 'We used flat 2D characters, bright gradients and short on-screen texts. Each scene shows one idea, such as diversity or career opportunities.'
WHERE slug = 'jti-nwa';

-- TBIBCOM
UPDATE projects SET
  description = 'Motion design videos for TBIBCOM that explain health topics in simple visuals. They cover patient education, the stages of surgery and the prevention of disability.',
  goal = 'TBIBCOM needed videos that explain medical subjects to patients and their families, in French and in Arabic.',
  approach = 'We explain each subject step by step, with short texts and simple drawings. The French video uses flat illustrations, and the Arabic ones a hand-drawn style.',
  outcome = 'Four landscape videos, from 1:17 to 4:19: one in French and three in Arabic.'
WHERE slug = 'tbibcom';

-- Morocco Tomato Conference 2026
UPDATE projects SET
  goal = 'The conference needed a film to announce its 2026 edition, and videos to present its sessions, panels and speakers.',
  approach = 'We combined filmed images of the tomato sector with animated trails that link the scenes, and composed original music for the film. The other videos use the same colours and shapes.'
WHERE slug = 'morocco-tomato-conference-2026';

-- CDG CAPITAL - MOROCCO
UPDATE projects SET
  description = 'Four motion design videos for CDG Capital. They cover eco-friendly habits at work, a financing service for companies and the bank''s approach to sustainable development.',
  goal = 'CDG Capital needed short videos to explain different subjects clearly, from everyday habits at the office to its E-Nssijam Cash financing service.',
  approach = 'We explain each subject step by step, with flat illustrations, icons and short texts. A character guides viewers through the video on office habits.',
  outcome = 'Four animated videos, from one minute to 3:45.'
WHERE slug = 'cdg-capital-morocco';

-- OPALINK
UPDATE projects SET
  goal = 'The OPALINK app needed a short video to present its main features and the idea behind it.',
  approach = 'We edited filmed scenes of everyday life and added animated messages and gifts on top of them, to show how people use the app.'
WHERE slug = 'opalink';

-- Nestlé
UPDATE projects SET
  description = 'Motion design for Nestlé''s social media campaigns in Morocco. Most of the videos are short vertical clips for the Fitness and Nesquik brands.',
  goal = 'Nestlé needed short videos to present its products in Morocco on social media, in French and Arabic.',
  approach = 'We animated product images, short texts and simple graphics, with a look suited to each brand. The project also includes recipe videos and videos about infant nutrition.'
WHERE slug = 'nestle';

-- BIC
UPDATE projects SET
  description = 'BIC''s yearly report turned into a motion design film. It goes through the year''s marketing activities, one after the other.',
  goal = 'BIC wanted to present its yearly report as a video instead of a document.',
  approach = 'Each activity has its own title, photos and key points, animated in BIC''s orange and black. Line drawings link the sections.',
  outcome = 'A 3:16 film that presents the year''s main activities.'
WHERE slug = 'bic';

-- EBC 2027
UPDATE projects SET
  description = 'Motion design for the Egypt Berry Conference 2027 in Cairo. The project includes a 70-second main film and a square video for social media.',
  goal = 'The conference needed to announce its 2027 edition in Cairo and invite berry professionals to register.',
  approach = 'The main film takes viewers from the berry fields along the Nile to the export port, in illustrated scenes. It ends with a QR code to register.',
  outcome = 'A 70-second main film and a 13-second square video.'
WHERE slug = 'ebc-2027';

-- Carrefour jeunesse
UPDATE projects SET
  description = 'Three educational motion design videos for Carrefour jeunesse-emploi Beauce-Nord, in Québec. They cover parental guidance, encouragement and a healthy space for online school.',
  goal = 'The organisation needed short videos to help parents support teenagers who study from home.',
  approach = 'Each video tells a small everyday scene between a teenager and a parent, with illustrated characters and speech bubbles. It shows a problem, then a better way to react.',
  outcome = 'Three animated videos, between 47 and 67 seconds long.'
WHERE slug = 'carrefour-jeunesse';

-- Vadela
UPDATE projects SET
  goal = 'Vadela needs animated content all year round, for its own brand and for its clients.',
  approach = 'We adapt the style to each request: illustrated stories, logo animations, seasonal greetings and social media posts.'
WHERE slug = 'vadela';

-- Morocco Berry Conference 2025
UPDATE projects SET
  approach = 'We illustrated Moroccan landscapes and berry professionals in 2D, with green and pink tones. The speaker, session and on-screen videos complete the set.'
WHERE slug = 'morocco-berry-conference-2025';

-- Bidaya Tea Series
UPDATE projects SET
  goal = 'Bidaya wanted to explain the first steps of starting a business to young founders in Morocco.',
  approach = 'We follow characters such as Ali, a young entrepreneur, through real questions: finding information, choosing a legal status, getting a loan. The films use flat 2D animation with subtitles.'
WHERE slug = 'biadaya-tea-series';

-- Morocco Berry Conference 2024
UPDATE projects SET
  approach = 'We used the same berry shapes and bright greens and pinks in every format, from the main video to the speaker videos and the on-screen clips.'
WHERE slug = 'morocco-berry-conference-2024';

-- Terroir du Maroc
UPDATE projects SET
  goal = 'Terroir du Maroc needed videos to present its online marketplace for local Moroccan products, in French and in Arabic.',
  approach = 'A presenter cooks in her kitchen and shows how to find and buy local products. We mixed these scenes with animated views of the marketplace.'
WHERE slug = 'terroir-du-maroc';

-- AFD - AEP NORD III Project - Experts
UPDATE projects SET
  goal = 'AFD needed a film to show how the project team worked with local people to find land for the new water installations.',
  approach = 'We edited interviews with images of the region and the installations. On-screen texts give the context and the key figures.'
WHERE slug = 'afd-aep-nord-iii-project-experts';

-- MPOX
UPDATE projects SET
  description = 'Two motion design videos about MPOX, one in Arabic and one in French. They explain how it spreads, its symptoms and how to protect yourself.',
  goal = 'The videos had to explain MPOX to the public in simple words, in Arabic and in French.',
  approach = 'A doctor character answers the main questions one by one. Simple icons show the symptoms and the right habits, and the videos end with where to find more information.',
  outcome = 'Two animated videos of about three minutes each.'
WHERE slug = 'mpox';

-- Morocco Berry Conference 2023
UPDATE projects SET
  goal = 'The Morocco Berry Conference needed a promotional video for its 2023 edition, plus videos for its speakers and screens.',
  approach = 'We animated the film in 2D at 12 frames per second, with coloured blocks, illustrated characters and large type.'
WHERE slug = 'morocco-berry-conference-2023';

-- NOVACIM
UPDATE projects SET
  goal = 'NOVACIM needed videos to present its cement and how it is made, and to give a voice to the people behind it.',
  approach = 'We edited interviews with the technical director, construction workers and NOVACIM''s teams, together with images of the plant, the laboratory and building sites. Animated titles and questions introduce each part.'
WHERE slug = 'novacim';

-- COP 22 - Surfin project
UPDATE projects SET
  goal = 'ADHOC needed a video to present the surf club project at COP22 in Marrakech and explain how it relates to the climate.',
  approach = 'We edited existing footage on climate change and the actions taken against it, then ended with 3D views of the surf club.'
WHERE slug = 'cop-22-surfin-project';

-- ESCA ECOLE DE MANAGEMENT
UPDATE projects SET
  description = 'Two videos for ESCA École de Management in Casablanca. One presents its new campus in the CFC district, and in the other a student talks about life at the school.',
  goal = 'ESCA needed videos to present its new campus and student life to future students.',
  approach = 'The campus film mixes images of the building and of students with large animated words such as Learn, Connect and Perform. In the second film, animated titles introduce each of the student''s points.',
  outcome = 'Two films: 1:06 for the new campus and 1:35 for the student''s story.'
WHERE slug = 'esca-ecole-de-management';

-- Drop the translations of every text changed above, so the old claims don't
-- stay online in Arabic or French. "Translate Missing" in the admin redoes them.
DO $$
DECLARE
  k text;
  doc jsonb;
  item record;
BEGIN
  FOREACH k IN ARRAY ARRAY['translations:ar:projects', 'translations:fr:projects'] LOOP
    -- Stored as JSON text inside a jsonb string.
    SELECT (value #>> '{}')::jsonb INTO doc FROM kv_store_e07959ec WHERE key = k;
    CONTINUE WHEN doc IS NULL;
    FOR item IN
      SELECT p.id::text AS id, p.description <> b.description AS d, p.goal <> b.goal AS g,
             p.approach <> b.approach AS a, p.outcome <> b.outcome AS o
      FROM projects p JOIN projects_goal_approach_backup b ON b.id = p.id
    LOOP
      IF item.d THEN doc := doc #- ARRAY[item.id, 'description']; END IF;
      IF item.g THEN doc := doc #- ARRAY[item.id, 'goal']; END IF;
      IF item.a THEN doc := doc #- ARRAY[item.id, 'approach']; END IF;
      IF item.o THEN doc := doc #- ARRAY[item.id, 'outcome']; END IF;
    END LOOP;
    UPDATE kv_store_e07959ec SET value = to_jsonb(doc::text) WHERE key = k;
  END LOOP;
END $$;

COMMIT;

-- Shows how many projects were changed (30 expected).
SELECT count(*) AS projects_changed
FROM projects p JOIN projects_goal_approach_backup b ON b.id = p.id
WHERE (p.description, p.goal, p.approach, p.outcome) IS DISTINCT FROM (b.description, b.goal, b.approach, b.outcome);
