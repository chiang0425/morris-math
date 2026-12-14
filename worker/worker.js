// Morris Math 同步後端（Cloudflare Worker + D1）
// 綁定：DB = D1 資料庫 morris-math；SYNC_CODE = 同步碼（Worker secret，不在這份程式碼裡）
const ALLOWED_ORIGIN = 'https://chiang0425.github.io';
const MAX_PUSH = 300;
const PULL_LIMIT = 1000;

const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const str = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

function validAttempt(r) {
  return r && str(r.id, 40) && int(r.ts, 0, 4e12) && str(r.lv, 20) && int(r.st, 1, 3) &&
    int(r.a, 0, 20) && int(r.b, 0, 20) && ['w', 'l', 'r'].includes(r.m) &&
    int(r.ok, 0, 1) && int(r.ms, 0, 600000) && str(r.dev, 40) && str(r.sid, 40) && int(r.rv || 0, 0, 1);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin');
    const cors = {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    if (origin === ALLOWED_ORIGIN) cors['Access-Control-Allow-Origin'] = origin;
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (url.pathname === '/' && req.method === 'GET') return new Response('morris-math-sync ok');
    if (url.pathname !== '/sync' || req.method !== 'POST') return json({ error: 'not_found' }, 404);
    if (origin && origin !== ALLOWED_ORIGIN) return json({ error: 'origin' }, 403);

    const auth = req.headers.get('Authorization') || '';
    const given = norm(auth.replace(/^Bearer\s+/i, ''));
    if (!given || !(await sameSecret(given, norm(env.SYNC_CODE)))) return json({ error: 'unauthorized' }, 401);

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
    const since = int(body.since, 0, Number.MAX_SAFE_INTEGER) ? body.since : 0;
    const push = Array.isArray(body.attempts) ? body.attempts.slice(0, MAX_PUSH).filter(validAttempt) : [];

    const stmts = push.map((r) =>
      env.DB.prepare(
        'INSERT OR IGNORE INTO attempts (id, ts, level, stage, a, b, miss, ok, ms, device, session, review) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
      ).bind(r.id, r.ts, r.lv, r.st, r.a, r.b, r.m, r.ok, r.ms, r.dev, r.sid, r.rv || 0)
    );
    const settings = body.settings && typeof body.settings === 'object' ? body.settings : {};
    for (const [k, s] of Object.entries(settings).slice(0, 20)) {
      if (!str(k, 30) || !s || !int(s.t, 0, 4e12)) continue;
      const v = JSON.stringify(s.v);
      if (v === undefined || v.length > 200) continue;
      stmts.push(
        env.DB.prepare(
          'INSERT INTO settings (k, v, t) VALUES (?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v, t=excluded.t WHERE excluded.t > settings.t'
        ).bind(k, v, s.t)
      );
    }
    for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));

    const rows = await env.DB.prepare(
      'SELECT seq, id, ts, level AS lv, stage AS st, a, b, miss AS m, ok, ms, device AS dev, session AS sid, review AS rv FROM attempts WHERE seq > ? ORDER BY seq LIMIT ?'
    ).bind(since, PULL_LIMIT).all();
    const list = rows.results || [];
    const cursor = list.length ? list[list.length - 1].seq : since;
    const srows = await env.DB.prepare('SELECT k, v, t FROM settings').all();
    const out = {};
    for (const s of srows.results || []) { try { out[s.k] = { v: JSON.parse(s.v), t: s.t }; } catch {} }

    return json({ accepted: push.length, attempts: list.map(({ seq, ...r }) => r), cursor, more: list.length === PULL_LIMIT, settings: out });
  },
};
