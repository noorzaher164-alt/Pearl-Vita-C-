// Vercel serverless function — replaces Netlify Functions admin-auth.mjs
// Set ADMIN_PASSWORD and TOKEN_SECRET in Vercel environment variables

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

async function hmac(secret, data) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

module.exports = async function handler(req, res) {
  Object.entries(CORS).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const adminPassword = process.env.ADMIN_PASSWORD || 'Nourhan@2025';
  const tokenSecret = process.env.TOKEN_SECRET || adminPassword;

  const { password } = req.body || {};

  if (password !== adminPassword) {
    await new Promise(r => setTimeout(r, 300));
    return res.status(401).json({ error: 'Incorrect password' });
  }

  const day = todayUtc();
  const token = await hmac(tokenSecret, `teacher:${day}`);
  return res.json({ token, day });
};
