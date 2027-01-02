-- Privacy policy (English): the sentence about AI uses the words of Google's rules for Workspace APIs.
-- It changes this sentence and the effective date, and only if the policy is still the one of 1 January 2027.
-- To undo: privacy_google_ai_undo.sql

DO $$
DECLARE new_text text;
BEGIN
  SELECT replace(replace(value #>> '{}',
    'We do not use data obtained through Google APIs to train artificial intelligence or machine learning models.',
    'We do not use data obtained through Google APIs, including Google Workspace APIs, to develop, improve, or train artificial intelligence or machine learning models.'),
    'Effective date: 1 January 2027', 'Effective date: 2 January 2027')
  INTO new_text FROM site_settings
  WHERE key = 'privacyContent' AND md5(value #>> '{}') = '77637f4b01237d92550e8a371220df7a';
  IF new_text IS NULL OR md5(new_text) <> 'e482a9236300229feb57f9d7cc3a3f91' THEN
    RAISE EXCEPTION 'The privacy policy is not the expected one. Nothing was updated.';
  END IF;
  UPDATE site_settings SET value = to_jsonb(new_text), updated_at = now() WHERE key = 'privacyContent';
END $$;
