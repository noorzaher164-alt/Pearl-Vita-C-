// Vercel serverless function — replaces Netlify Functions session.mjs
// Uses Upstash Redis for session storage (set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN in Vercel env vars)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

async function redisExec(...args) {
  const BASE = process.env.UPSTASH_REDIS_REST_URL;
  const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
  const res = await fetch(BASE, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const data = await res.json();
  return data.result;
}

async function getSession(pin) {
  const result = await redisExec('GET', `session:${pin}`);
  return result != null ? JSON.parse(result) : null;
}

async function setSession(pin, value) {
  await redisExec('SET', `session:${pin}`, JSON.stringify(value), 'EX', 7200);
}

async function deleteSession(pin) {
  await redisExec('DEL', `session:${pin}`);
}

function deepMerge(target, source) {
  if (typeof source !== 'object' || source === null) return source;
  if (Array.isArray(target) || Array.isArray(source)) return source;
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (
      typeof source[key] === 'object' && source[key] !== null &&
      typeof target[key] === 'object' && target[key] !== null &&
      !Array.isArray(source[key]) && !Array.isArray(target[key])
    ) {
      result[key] = deepMerge(target[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

module.exports = async function handler(req, res) {
  Object.entries(CORS).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method === 'OPTIONS') return res.status(204).end();

  const pin = req.query.pin;
  if (!pin) return res.status(400).json({ error: 'Missing pin' });

  if (req.method === 'GET') {
    const data = await getSession(pin).catch(() => null);
    return res.json(data ?? null);
  }

  if (req.method === 'POST') {
    await setSession(pin, req.body);
    return res.json({ ok: true });
  }

  if (req.method === 'PATCH') {
    const current = await getSession(pin).catch(() => null) ?? {};
    const merged = deepMerge(current, req.body);
    await setSession(pin, merged);
    return res.json({ ok: true });
  }

  if (req.method === 'DELETE') {
    await deleteSession(pin).catch(() => {});
    return res.json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
