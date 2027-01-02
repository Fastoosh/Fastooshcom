-- Undoes privacy_google_ai.sql.

DO $$
DECLARE new_text text;
BEGIN
  SELECT replace(replace(value #>> '{}',
    'We do not use data obtained through Google APIs, including Google Workspace APIs, to develop, improve, or train artificial intelligence or machine learning models.',
    'We do not use data obtained through Google APIs to train artificial intelligence or machine learning models.'),
    'Effective date: 2 January 2027', 'Effective date: 1 January 2027')
  INTO new_text FROM site_settings
  WHERE key = 'privacyContent' AND md5(value #>> '{}') = 'e482a9236300229feb57f9d7cc3a3f91';
  IF new_text IS NULL OR md5(new_text) <> '77637f4b01237d92550e8a371220df7a' THEN
    RAISE EXCEPTION 'The privacy policy is not the expected one. Nothing was updated.';
  END IF;
  UPDATE site_settings SET value = to_jsonb(new_text), updated_at = now() WHERE key = 'privacyContent';
END $$;
