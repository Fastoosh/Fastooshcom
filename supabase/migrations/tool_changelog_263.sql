-- Fastoosh Data Automator: adds version 2.6.3 to the changelog.
-- Run last: installed panels then show the update message, so the new .zxp must be online.
-- To undo: the bin beside 2.6.3 in the admin.

DO $$
BEGIN
  UPDATE kv_store_e07959ec SET value = value || jsonb_build_array($fx${"type":"patch","title":"Watch keeps your Excel file as it is","changes":[{"type":"improved","description":"Watch writes only the status in your .xlsx or .xlsm file: colors, column widths, charts, drop-down lists and macros stay"},{"type":"improved","description":"While Watch runs, the panel says what it does instead of showing a number of rows"},{"type":"fix","description":"Use rows no longer goes back to All rows when Watch reads the table again"},{"type":"fix","description":"In an Excel table that does not start on the first row, the status goes in the right row"}],"version":"2.6.3","releaseDate":"2026-12-31"}$fx$::jsonb)
  WHERE key = 'tool_changelog:fastoosh-data-automator' AND jsonb_typeof(value) = 'array'
    AND NOT value @> '[{"version": "2.6.3"}]';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The changelog was not found, or 2.6.3 is already in it. Nothing was updated.';
  END IF;
END $$;
