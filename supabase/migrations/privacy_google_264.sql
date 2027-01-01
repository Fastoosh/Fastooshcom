-- Privacy policy (English): version 2.6.4 no longer asks for the Google Drive permission.
-- Run it when 2.6.4 is online. The effective date becomes the day it runs.
-- It changes only this text, and only if it is still the version of privacy_google_2027.sql.
-- To undo: privacy_google_264_undo.sql

DO $$
BEGIN
  UPDATE site_settings SET value = to_jsonb(replace($pol$<h2>Privacy Policy</h2>
<p>Effective date: @DATE@</p>
<p>Fastoosh Tools respects your privacy. This policy explains what we collect and why.</p>
<h2>1) Data we collect</h2>
<h3>A) Website / account data (fastoosh.com)</h3>
<ul>
<li>Name (optional), email, account login details</li>
<li>Support messages and attachments you send us (e.g., screenshots/logs if you choose to share them)</li>
<li>Purchase status/entitlements needed to provide access and support</li>
</ul>
<h3>B) Payment data</h3>
<p>Payments are processed by payment providers (e.g., Gumroad or Lemon Squeezy). We do not store your full card details. We may receive limited transaction details such as purchase ID, product purchased, and billing email to deliver access and support.</p>
<h3>C) Product / license data</h3>
<p>Our tools are designed to work locally. Some products may require license validation and may process:</p>
<ul>
<li>License key, license status (active/expired), and basic activation data to enforce license terms and prevent abuse: a code that identifies the device, the name of the computer and of its user account, the operating system and the version of the tool.</li>
</ul>
<p>We do not collect your project files or creative content.</p>
<h2>2) Google account integration (Fastoosh Data Automator)</h2>
<p>Fastoosh Data Automator is an Adobe After Effects panel that can optionally connect to your Google account using Google's official OAuth 2.0 authentication. This section explains exactly what that connection does and does not do.</p>
<h3>A) What we ask permission for</h3>
<p>When you click "Connect" under Google Sheet inside Fastoosh Data Automator, Google's standard consent screen will ask you to grant the app the following permissions:</p>
<ul>
<li><strong>See, edit, create, and delete all your Google Sheets spreadsheets</strong> (<code>https://www.googleapis.com/auth/spreadsheets</code>) — required so the app can read the spreadsheet you select, write status values back to it, and create a new spreadsheet or add a tab when you ask for one.</li>
<li><strong>Your basic profile email</strong> (<code>openid</code> and <code>userinfo.email</code>) — used only to display which Google account is currently connected inside the Fastoosh panel.</li>
</ul>
<p>Versions before 2.6.4 also asked for a Google Drive permission (<code>drive.file</code>). It was used only to create a new spreadsheet, and newer versions no longer ask for it. To remove it, click "Disconnect" in the panel, then "Connect".</p>
<h3>B) What we actually read from your Google account</h3>
<p>We only read the spreadsheet you explicitly point Fastoosh Data Automator to, by pasting its address. Even though Google's permission language grants broader access at the API level, the app does not list, browse, or open any other spreadsheets, files, or Google services. We never access Gmail, Calendar or Contacts, and we never read the other files in your Drive.</p>
<p>From the spreadsheet you select, the app reads its name, the list of its tabs, and the content of the tab you choose: the text, numbers and media file names used to fill your After Effects compositions.</p>
<h3>C) What we write to your Google account</h3>
<p>The app writes to your Google account only when you use one of these features:</p>
<ul>
<li><strong>Watch</strong>, which renders rows as they become ready. It writes short status values in the status column you choose, such as <code>rendering</code> followed by a code for the computer and the time, <code>done</code>, or <code>failed</code> with a short reason.</li>
<li><strong>Retry of failed rows</strong>. It changes the status of those rows back to your "ready" word.</li>
<li><strong>Create my spreadsheet</strong>. It creates a new spreadsheet in your Drive, or adds a new tab to a spreadsheet you choose, with the column names of your template.</li>
</ul>
<p>The app does not change any other cell, and it never deletes your rows, tabs or files.</p>
<h3>D) Where your data is processed</h3>
<p>All spreadsheet content read by Fastoosh Data Automator is processed locally on your computer by the Fastoosh panel running inside Adobe After Effects. We do not transmit your spreadsheet contents to any Fastoosh server or any third party. The content you use becomes part of your own After Effects project and videos, which stay on your computer.</p>
<h3>E) Where credentials are stored</h3>
<p>The authentication token Google issues to Fastoosh Data Automator, and the email address of the connected account, are stored in a file inside your user profile folder on your computer. The token is sent only to Google, to read and write your spreadsheet. It is never sent to Fastoosh or to any third party.</p>
<h3>F) How to revoke access</h3>
<p>You can revoke Fastoosh Data Automator's access to your Google account at any time:</p>
<ul>
<li>From inside the Fastoosh panel, open Data, choose Google Sheet and click "Disconnect". This deletes the token from your computer and asks Google to cancel it.</li>
<li>Or from your Google account, go to <a href="https://myaccount.google.com/permissions">myaccount.google.com → Security → Third-party apps with account access</a> and remove Fastoosh Data Automator.</li>
</ul>
<h3>G) Setup files</h3>
<p>So that you can continue your work later, the app saves your setup on your computer: in your user profile folder, and in a file you choose when you save a setup. For a Google Sheet, this includes its address, the name of the tab and the column names, not the rows. You can delete these files at any time.</p>
<h3>H) Google API Services User Data Policy — Limited Use</h3>
<p>Fastoosh Data Automator's use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
<h2>3) How we use data</h2>
<p>We use data to:</p>
<ul>
<li>Provide downloads, license access, and subscription management</li>
<li>Provide customer support and fix bugs</li>
<li>Prevent fraud and abuse</li>
<li>Comply with legal/tax requirements</li>
</ul>
<h2>4) What we do NOT do</h2>
<ul>
<li>We do not sell your personal data.</li>
<li>We do not intentionally collect or upload your creative project content from within our apps/tools.</li>
<li>We do not transmit the contents of spreadsheets you connect to Fastoosh Data Automator to any server we control.</li>
<li>We do not use data obtained through Google APIs to train artificial intelligence or machine learning models.</li>
</ul>
<h2>5) Sharing</h2>
<p>We share data only with:</p>
<ul>
<li>Payment/commerce providers (e.g., Gumroad or Lemon Squeezy) to process purchases</li>
<li>Hosting/analytics/support providers needed to operate the website (if used)</li>
<li>Authorities if legally required</li>
</ul>
<p>We do not share data received from Google APIs with any third party.</p>
<h2>6) Data retention</h2>
<p>We keep account and purchase records as needed for access, support, and legal obligations. You can request deletion where legally possible. Authentication tokens and setup files created by Fastoosh Data Automator remain on your own computer until you disconnect the integration or delete the relevant files; they are not retained on any Fastoosh server.</p>
<h2>7) Your rights</h2>
<p>You can request access, correction, or deletion of your personal data by emailing <a href="mailto:youssef@fastoosh.com">youssef@fastoosh.com</a>.</p>
<h2>8) Security</h2>
<p>We take reasonable measures to protect accounts and data, but no system is 100% secure. Google authentication tokens are stored in your own user profile folder, so anyone who can use your account on that computer could use them. Click "Disconnect" before you give a computer to somebody else.</p>
<h2>9) Contact</h2>
<p>Privacy questions: <a href="mailto:youssef@fastoosh.com">youssef@fastoosh.com</a></p>$pol$::text, '@DATE@', to_char(now(), 'FMDD FMMonth YYYY'))), updated_at = now()
  WHERE key = 'privacyContent' AND md5(value #>> '{}') = 'e408db42e6402ad59b7bfa8318f74203';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The privacy policy is not the expected one. Nothing was updated.';
  END IF;
END $$;
