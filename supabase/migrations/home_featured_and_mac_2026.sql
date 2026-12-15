-- 1. Changes the six featured projects on the home page.
-- 2. Rewrites the MAC 2026 project from what its videos show. Its address
--    (/projects/mac-2026) stays the same.
-- Run once in the Supabase SQL editor. The previous values are saved first;
-- home_featured_and_mac_2026_undo.sql restores them.

BEGIN;

-- Backup (not readable with the site's public key).
CREATE TABLE projects_featured_mac_backup AS
  SELECT id, featured, title, client, description, goal, approach, outcome, deliverables FROM projects;
ALTER TABLE projects_featured_mac_backup ENABLE ROW LEVEL SECURITY;

UPDATE projects SET featured = id IN (
  '2d809d36-5710-41f4-b208-f407e95d487d',  -- General Electric
  '83954f2b-11f7-459c-bfd1-71895b51d779',  -- Gartner
  'd540e8b8-3b35-4cc8-9a96-9806eb96d19c',  -- Morocco Berry Conference 2026
  '4f1d6749-9e53-4850-b0e0-b0d87102e52c',  -- Careem
  'f0ac20b8-4881-4229-8e49-dd8632f1f2d1',  -- Nestlé
  '5fc7ba7c-48d1-4be4-8c64-758d40055cb8'   -- Upshift - UNICEF
);

UPDATE projects SET
  title = 'Morocco Avocado Conference 2026',
  client = 'Green Smile',
  description = 'Motion design and video for the first Morocco Avocado Conference, held in Tangier. The project includes the promotional film in English and Arabic, vertical speaker videos, on-screen animations and a recap film.',
  goal = 'Green Smile needed to announce the conference and its two-day fertigation training, introduce the speakers and prepare the animations for the event''s screens.',
  approach = 'We used avocado shapes and a green palette across every format: the promotional film, the vertical speaker videos, the session and question screens, and the registration banner.',
  outcome = 'A promotional film in two languages, 14 vertical speaker videos, five on-screen animations, a registration banner and a 3:51 recap film.',
  deliverables = ARRAY['1:05 promotional film in English', '1:08 promotional film in Arabic', '14 vertical speaker videos', '5 on-screen animations (opening, sessions, questions)', '3:51 recap film with speaker interviews', 'Animated registration banner in French']::text[]
WHERE id = 'bcf12840-af68-44ac-87ee-a833e6fa822f';

COMMIT;

-- Shows the result: the six featured projects, then the avocado conference.
SELECT title, client, featured FROM projects
WHERE featured OR id = 'bcf12840-af68-44ac-87ee-a833e6fa822f'
ORDER BY featured DESC, order_index;
