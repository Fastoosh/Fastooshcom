-- Puts back the privacy policy from before privacy_google_2027.sql.

DO $$
BEGIN
  UPDATE site_settings SET value = to_jsonb($pol$<h2>Privacy Policy</h2>
<p>Effective date: 01-01-2026</p>
<p>Fastoosh Tools respects your privacy. This policy explains what we collect and why.</p>

<h2>1) Data we collect</h2>
<h3>A) Website / account data (fastoosh.com)</h3>
<ul>
<li>Name (optional), email, account login details</li>
<li>Support messages and attachments you send us (e.g., screenshots/logs if you choose to share them)</li>
<li>Purchase status/entitlements needed to provide access and support</li>
</ul>

<h3>B) Payment data</h3>
<p>Payments are processed by payment providers (e.g., Lemon Squeezy). We do not store your full card details. We may receive limited transaction details such as purchase ID, product purchased, and billing email to deliver access and support.</p>

<h3>C) Product / license data</h3>
<p>Our tools are designed to work locally. Some products may require license validation and may process:</p>
<ul>
<li>License key, license status (active/expired), and basic activation metadata (e.g., device identifier hash) to enforce license terms and prevent abuse.</li>
</ul>
<p>We do not collect your project files or creative content.</p>

<h2>2) Google account integration (Fastoosh Data Automator)</h2>
<p>Fastoosh Data Automator is an Adobe After Effects panel that can optionally connect to your Google account using Google's official OAuth 2.0 authentication. This section explains exactly what that connection does and does not do.</p>

<h3>A) What we ask permission for</h3>
<p>When you click "Connect Google account" inside Fastoosh Data Automator, Google's standard consent screen will ask you to grant the app the following permissions:</p>
<ul>
<li><strong>See, edit, create, and delete all your Google Sheets spreadsheets</strong> (<code>https://www.googleapis.com/auth/spreadsheets</code>) — required so the app can read the spreadsheet you select and write status values back to it.</li>
<li><strong>Your basic profile email</strong> (<code>openid</code> and <code>userinfo.email</code>) — used only to display which Google account is currently connected inside the Fastoosh panel.</li>
</ul>

<h3>B) What we actually read from your Google account</h3>
<p>We only read the spreadsheet you explicitly point Fastoosh Data Automator to. Even though Google's permission language grants broader access at the API level, the app does not list, browse, or open any other spreadsheets, files, or Google services. We never access Gmail, Drive files, Calendar, Contacts, or any other Google service.</p>
<p>From the spreadsheet you select, the app reads the rows and columns needed to populate your After Effects compositions — for example, text values and media file references.</p>

<h3>C) What we write to your Google account</h3>
<p>When the auto-render watcher feature is enabled, Fastoosh Data Automator writes short status values (such as <code>rendering</code> and <code>done</code>) back to a status column you configure inside the spreadsheet you selected. This lets you and your team see which rows have been processed. We never modify any other cell, column, sheet, or spreadsheet.</p>

<h3>D) Where your data is processed</h3>
<p>All spreadsheet content read by Fastoosh Data Automator is processed locally on your computer by the Fastoosh panel running inside Adobe After Effects. We do not transmit your spreadsheet contents to any Fastoosh server or any third party.</p>

<h3>E) Where credentials are stored</h3>
<p>The authentication token Google issues to Fastoosh Data Automator is stored locally on your computer in a file with restricted permissions, inside your user profile folder. This token is never transmitted to Fastoosh or to any third party.</p>

<h3>F) How to revoke access</h3>
<p>You can revoke Fastoosh Data Automator's access to your Google account at any time:</p>
<ul>
<li>From inside the Fastoosh panel, click "Disconnect" in the watcher settings.</li>
<li>Or from your Google account, go to <a href="https://myaccount.google.com/permissions">myaccount.google.com → Security → Third-party apps with account access</a> and remove Fastoosh Data Automator.</li>
</ul>

<h3>G) Local cache file</h3>
<p>Fastoosh Data Automator stores a small local cache next to your After Effects project recording which rows it has rendered, using row content hashes and render timestamps. This file does not contain the original spreadsheet data and can be deleted at any time without affecting your project.</p>

<h3>H) Google API Services User Data Policy — Limited Use</h3>
<p>Fastoosh Data Automator's use and transfer of information received from Google APIs to any other app will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>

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
<li>Payment/commerce providers (e.g., Lemon Squeezy) to process purchases</li>
<li>Hosting/analytics/support providers needed to operate the website (if used)</li>
<li>Authorities if legally required</li>
</ul>
<p>We do not share data received from Google APIs with any third party.</p>

<h2>6) Data retention</h2>
<p>We keep account and purchase records as needed for access, support, and legal obligations. You can request deletion where legally possible. Authentication tokens and local caches created by Fastoosh Data Automator remain on your own computer until you disconnect the integration or delete the relevant files; they are not retained on any Fastoosh server.</p>

<h2>7) Your rights</h2>
<p>You can request access, correction, or deletion of your personal data by emailing <a href="mailto:youssef@fastoosh.com">youssef@fastoosh.com</a>.</p>

<h2>8) Security</h2>
<p>We take reasonable measures to protect accounts and data, but no system is 100% secure. Locally stored Google authentication tokens are written with restrictive file permissions to limit access to your user account on the computer where Fastoosh Data Automator is installed.</p>

<h2>9) Contact</h2>
<p>Privacy questions: <a href="mailto:youssef@fastoosh.com">youssef@fastoosh.com</a></p>$pol$::text), updated_at = now()
  WHERE key = 'privacyContent' AND md5(value #>> '{}') = 'e408db42e6402ad59b7bfa8318f74203';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The privacy policy is not the expected one. Nothing was updated.';
  END IF;
END $$;
