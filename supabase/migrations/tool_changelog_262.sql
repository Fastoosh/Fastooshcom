-- Fastoosh Data Automator: adds version 2.6.2 to the changelog.
-- Run last: installed panels then show the update message, so the new .zxp must be online.
-- To undo: the bin beside 2.6.2 in the admin.

DO $$
BEGIN
  UPDATE kv_store_e07959ec SET value = value || jsonb_build_array($fx${"type":"patch","title":"Shrink long texts from Preview, and steadier matching","changes":[{"type":"improved","description":"With Pro, Preview also checks your texts first: if some are too long for their box, shrink them, continue anyway, or stop and correct your table"},{"type":"improved","description":"Generate checks them every time too, even when Start rendering right away is off"},{"type":"fix","description":"Choosing a comp matches its layers every time, without Match again: also after Clear setup, after Load setup, or when you load the data later"},{"type":"fix","description":"With Pro, Preview no longer asks for an output folder"},{"type":"fix","description":"A tooltip no longer stays at the top of the panel during or after a run"}],"version":"2.6.2","releaseDate":"2026-12-31"}$fx$::jsonb)
  WHERE key = 'tool_changelog:fastoosh-data-automator' AND jsonb_typeof(value) = 'array'
    AND NOT value @> '[{"version": "2.6.2"}]';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The changelog was not found, or 2.6.2 is already in it. Nothing was updated.';
  END IF;
END $$;
