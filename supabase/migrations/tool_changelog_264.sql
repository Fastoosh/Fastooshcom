-- Fastoosh Data Automator: adds version 2.6.4 to the changelog.
-- Run last: installed panels then show the update message, so the new .zxp must be online.
-- To undo: the bin beside 2.6.4 in the admin.

DO $$
BEGIN
  UPDATE kv_store_e07959ec SET value = value || jsonb_build_array($fx${"type":"patch","title":"Watch keeps every video, and Google asks for less","changes":[{"type":"improved","description":"Watch accepts your ready word in capitals or small letters: ready, Ready or READY"},{"type":"improved","description":"Google Sheet asks only for access to Google Sheets and your email address, no longer for Google Drive"},{"type":"improved","description":"Create my spreadsheet gives a new Google Sheet a purple header and columns as wide as their names"},{"type":"improved","description":"A line beside Connect reminds you to tick the box for Google Sheets on Google's page"},{"type":"fix","description":"Watch turns off Multi-Frame Rendering while it renders, because After Effects could crash with it. Your own setting comes back after each video"},{"type":"fix","description":"Watch never replaces a video that is already in the folder: the new one gets a number"},{"type":"improved","description":"A video made by Watch can take longer than before. Generate keeps its speed"},{"type":"improved","description":"To remove the Google Drive permission you gave to an older version, click Disconnect, then Connect"}],"version":"2.6.4","releaseDate":"2027-01-01"}$fx$::jsonb)
  WHERE key = 'tool_changelog:fastoosh-data-automator' AND jsonb_typeof(value) = 'array'
    AND NOT value @> '[{"version": "2.6.4"}]';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The changelog was not found, or 2.6.4 is already in it. Nothing was updated.';
  END IF;
END $$;
