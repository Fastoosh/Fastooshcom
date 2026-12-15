-- General Electric: the 3D models were supplied, so the text no longer says we
-- modelled the scanner. Run once in the Supabase SQL editor.

UPDATE projects SET approach = 'We animated the supplied 3D models of the scanner in After Effects, with motion graphics that present its technology and key figures clearly.'
WHERE slug = 'general-electric'
RETURNING title, approach;
