// Weekly refund check (Admin → Licenses → Refunds).
// Vercel runs this every Monday (see "crons" in vercel.json) and sends
// "Authorization: Bearer <CRON_SECRET>". It passes the same secret to the
// Supabase server, which reads the sales from Gumroad and cancels the keys of
// fully refunded ones. Uses the same CRON_SECRET as weekly-summary.js.
const PROJECT_ID = 'ksndambbafpzxquxsgdw'; // same as utils/supabase/info.tsx
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtzbmRhbWJiYWZwenhxdXhzZ2R3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3NDYzNjMsImV4cCI6MjA4NzMyMjM2M30.bZ2m03ZHXN4eSNiBN1ygE-OU73md-RudERUhKzNEPgg';
const URL = `https://${PROJECT_ID}.supabase.co/functions/v1/make-server-e07959ec/cron/check-refunds`;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET || '';
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    res.statusCode = 401;
    return res.end('Unauthorized');
  }
  try {
    const r = await fetch(URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ANON_KEY}`, 'X-Cron-Secret': secret, 'Content-Type': 'application/json' },
      body: '{}',
    });
    const text = await r.text();
    res.statusCode = r.ok ? 200 : 502;
    res.setHeader('Content-Type', 'application/json');
    return res.end(text);
  } catch (e) {
    res.statusCode = 502;
    return res.end(String(e));
  }
}
