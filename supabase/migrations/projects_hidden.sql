-- "Hidden" switch for projects (Admin → Projects). Safe to run more than once.
-- Run this BEFORE deploying the matching server/index.tsx.

ALTER TABLE projects ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT false;

-- The table can also be read directly with the site's public key. A restrictive
-- policy applies on top of the existing "anyone can view" one, so hidden rows
-- stay private there too. The server uses the service role and is unaffected.
DROP POLICY IF EXISTS "Hidden projects stay private" ON projects;
CREATE POLICY "Hidden projects stay private" ON projects
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (NOT hidden);
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- Let the API see the new column right away.
NOTIFY pgrst, 'reload schema';
