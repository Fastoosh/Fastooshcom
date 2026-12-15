-- NOVACIM was made in 2024 (it said 2025). The work with Vadela ended in 2024
-- (it said 2022). Run once in the Supabase SQL editor.

UPDATE projects SET year = 2024 WHERE slug IN ('novacim', 'vadela')
RETURNING title, year;
