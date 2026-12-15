-- Sets the client of the Egypt Berry Conference 2027 project to Green Smile
-- (it was Vadela). Run once in the Supabase SQL editor.
-- To undo: the same line with 'Vadela'.

UPDATE projects SET client = 'Green Smile' WHERE slug = 'ebc-2027'
RETURNING title, client;
