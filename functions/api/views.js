// Blip Guides — честный счётчик просмотров клипов (05.12.2026).
// D1 (привязка DB): +1 от одного посетителя на один клип не чаще раза в сутки. Храним только хэш (соль+IP+браузер+дата+клип), сам IP — нет.
let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS views (slug TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS seen (h TEXT PRIMARY KEY, d TEXT NOT NULL)'),
  ]);
  ready = true;
}
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const SLUG = /^[a-z0-9-]{3,80}$/;
async function known(env, request) {
  try {
    const r = await env.ASSETS.fetch(new URL('/video/clips.json', request.url));
    return new Set(r.ok ? await r.json() : []);
  } catch (e) { return new Set(); }
}
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({});
  await init(env.DB);
  const s = (new URL(request.url).searchParams.get('s') || '').split(',').filter(x => SLUG.test(x)).slice(0, 200);
  if (!s.length) return json({});
  const rows = await env.DB.prepare(`SELECT slug, n FROM views WHERE slug IN (${s.map(() => '?').join(',')})`).bind(...s).all();
  const out = {}; for (const x of s) out[x] = 0;
  for (const r of rows.results || []) out[r.slug] = r.n;
  return json(out);
}
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'no db' }, 503);
  let body; try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400); }
  const slug = String(body.s || '');
  if (!SLUG.test(slug) || !(await known(env, request)).has(slug)) return json({ error: 'unknown clip' }, 404);
  await init(env.DB);
  const day = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get('cf-connecting-ip') || '';
  const ua = request.headers.get('user-agent') || '';
  const h = await sha([env.VIEW_SALT || 'blipguides', ip, ua, day, slug].join('|'));
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO seen (h, d) VALUES (?, ?)').bind(h, day).run();
  if (ins.meta && ins.meta.changes > 0) {
    await env.DB.prepare('INSERT INTO views (slug, n) VALUES (?, 1) ON CONFLICT(slug) DO UPDATE SET n = n + 1').bind(slug).run();
    if (Math.random() < 0.02) {
      const old = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
      await env.DB.prepare('DELETE FROM seen WHERE d < ?').bind(old).run();
    }
  }
  const r = await env.DB.prepare('SELECT n FROM views WHERE slug = ?').bind(slug).first();
  return json({ n: r ? r.n : 0 });
}
