// Blip Guides — приём заявок «Отправь своё видео» (05.12.2026).
// Шаг 1: POST {nick, link | file{name,size,type,duration}, rubric, desc, channel, rights, age18, token} → проверка Turnstile, лимит частоты,
//         meta.json в приватный бакет R2 (привязка SUBMISSIONS); для файла — подписанная ссылка PUT (S3 API R2, действует 15 минут).
// Шаг 2 (только файл): POST {done:id, sig} → проверяем, что файл загружен и не больше 100 МБ, отмечаем в meta.json.
// Заявка = папка submissions/<дата>-<id>/ (video.<ext> + meta.json).
const RUB = { feily: 'Фейлы', ogrableniya: 'Ограбления', tryuki: 'Трюки', bagi: 'Баги', smeshnoe: 'Смешное' };
const TYPES = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
const MAXB = 100 * 1024 * 1024, MAXS = 60;
const TXT_RIGHTS = 'Это моё видео. Разрешаю Blip Guides публиковать его на сайте и в соцсетях, делать на него реакции и указывать мой ник.';
const TXT_AGE = 'Мне есть 18 лет.';
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function sha(s) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
async function hmac(key, s) { const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return crypto.subtle.sign('HMAC', k, enc.encode(s)); }
const rfc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
async function presignGet(env, key, secs = 604800) {
  const host = `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const bucket = env.R2_SUBMIT_BUCKET || 'blipguides-submissions';
  const amz = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); const day = amz.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`;
  const path = '/' + [bucket, ...key.split('/')].map(rfc).join('/');
  const q = { 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${env.R2_ACCESS_KEY_ID}/${scope}`, 'X-Amz-Date': amz, 'X-Amz-Expires': String(secs), 'X-Amz-SignedHeaders': 'host' };
  const qs = Object.keys(q).sort().map(k => `${rfc(k)}=${rfc(q[k])}`).join('&');
  const creq = ['GET', path, qs, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', amz, scope, await sha(creq)].join('\n');
  let k = await hmac('AWS4' + env.R2_SECRET_ACCESS_KEY, day);
  k = await hmac(k, 'auto'); k = await hmac(k, 's3'); k = await hmac(k, 'aws4_request');
  return `https://${host}${path}?${qs}&X-Amz-Signature=${hex(await hmac(k, sts))}`;
}
// Уведомление в Telegram (переменные TG_BOT_TOKEN и TG_CHAT_ID; без них просто не отправляется)
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function notify(env, meta, videoUrl) {
  if (!env.TG_BOT_TOKEN || !env.TG_CHAT_ID) return;
  const L = [`🎬 <b>Новая заявка — видео GTA 6</b>`, `Ник: <b>${esc(meta.nick)}</b>`, `Рубрика: ${esc(meta.rubric_name)}`];
  if (meta.desc) L.push(`Описание: ${esc(meta.desc)}`);
  if (meta.link) L.push(`Ссылка: ${esc(meta.link)}`);
  if (meta.file) L.push(`Файл: ${esc(meta.file.name)} · ${(meta.file.stored_size || meta.file.size) / 1048576 > 0 ? ((meta.file.stored_size || meta.file.size) / 1048576).toFixed(1) : '?'} МБ · ${esc(meta.file.duration)} с`);
  if (videoUrl) L.push(`<a href="${esc(videoUrl)}">Смотреть видео</a> (ссылка работает 7 дней)`);
  if (meta.channel) L.push(`Канал автора: ${esc(meta.channel)}`);
  L.push(`Папка в R2: <code>submissions/${esc(meta.id)}/</code>`);
  try {
    await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TG_CHAT_ID, text: L.join('\n'), parse_mode: 'HTML', disable_web_page_preview: true }) });
  } catch (e) {}
}
async function presignPut(env, key, contentType) {
  const host = `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const bucket = env.R2_SUBMIT_BUCKET || 'blipguides-submissions';
  const now = new Date(); const amz = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); const day = amz.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`;
  const path = '/' + [bucket, ...key.split('/')].map(rfc).join('/');
  const q = { 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${env.R2_ACCESS_KEY_ID}/${scope}`, 'X-Amz-Date': amz, 'X-Amz-Expires': '900', 'X-Amz-SignedHeaders': 'content-type;host' };
  const qs = Object.keys(q).sort().map(k => `${rfc(k)}=${rfc(q[k])}`).join('&');
  const creq = ['PUT', path, qs, `content-type:${contentType}\nhost:${host}\n`, 'content-type;host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', amz, scope, await sha(creq)].join('\n');
  let k = await hmac('AWS4' + env.R2_SECRET_ACCESS_KEY, day);
  k = await hmac(k, 'auto'); k = await hmac(k, 's3'); k = await hmac(k, 'aws4_request');
  return `https://${host}${path}?${qs}&X-Amz-Signature=${hex(await hmac(k, sts))}`;
}
function okLink(u) {
  let x; try { x = new URL(u); } catch (e) { return false; }
  if (!/^https?:$/.test(x.protocol)) return false;
  const h = x.hostname.toLowerCase().replace(/^(www\.|m\.)/, ''), p = x.pathname;
  if (['tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'].includes(h)) return true;
  if (h === 'instagram.com') return /^\/(reel|reels)\//.test(p);
  if (h === 'youtube.com') return /^\/shorts\//.test(p);
  return false;
}
const okUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.'); } catch (e) { return false; } };
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
async function secretKey(env) { return env.SUBMIT_SECRET || env.R2_SECRET_ACCESS_KEY || ''; }
let ready = false;
async function rateLimit(env, request) {
  if (!env.DB) return true;
  if (!ready) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS rl (h TEXT NOT NULL, ts INTEGER NOT NULL)').run(); ready = true; }
  const h = await sha((env.VIEW_SALT || 'blipguides') + '|rl|' + (request.headers.get('cf-connecting-ip') || ''));
  const now = Math.floor(Date.now() / 1000);
  const r = await env.DB.prepare('SELECT SUM(ts > ?) AS hr, COUNT(*) AS dy FROM rl WHERE h = ? AND ts > ?').bind(now - 3600, h, now - 86400).first();
  if (r && ((r.hr || 0) >= 5 || (r.dy || 0) >= 20)) return false;
  await env.DB.prepare('INSERT INTO rl (h, ts) VALUES (?, ?)').bind(h, now).run();
  if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM rl WHERE ts < ?').bind(now - 86400).run();
  return true;
}
export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.SUBMISSIONS) return json({ error: 'Приём видео ещё не настроен. Попробуйте позже.' }, 503);
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'Неверный запрос.' }, 400); }

  // ── шаг 2: файл загружен
  if (b.done) {
    const id = String(b.done);
    if (!/^\d{4}-\d\d-\d\d-[a-f0-9]{12}$/.test(id)) return json({ error: 'Неверная заявка.' }, 400);
    const sig = hex(await hmac(await secretKey(env), id));
    if (sig !== b.sig) return json({ error: 'Неверная заявка.' }, 403);
    const mo = await env.SUBMISSIONS.get(`submissions/${id}/meta.json`);
    if (!mo) return json({ error: 'Заявка не найдена.' }, 404);
    const meta = await mo.json();
    const key = `submissions/${id}/video.${meta.file.ext}`;
    const head = await env.SUBMISSIONS.head(key);
    if (!head) return json({ error: 'Файл не дошёл. Попробуйте ещё раз.' }, 400);
    if (head.size > MAXB) { await env.SUBMISSIONS.delete(key); return json({ error: 'Файл больше 100 МБ.' }, 400); }
    meta.uploaded = true; meta.file.stored_size = head.size; meta.uploaded_at = new Date().toISOString();
    await env.SUBMISSIONS.put(`submissions/${id}/meta.json`, JSON.stringify(meta, null, 2), { httpMetadata: { contentType: 'application/json' } });
    waitUntil(presignGet(env, key).then(u => notify(env, meta, u)));
    return json({ ok: true });
  }

  // ── шаг 1: заявка
  const nick = clean(b.nick, 40), link = clean(b.link, 300), desc = clean(b.desc, 300), channel = clean(b.channel, 200);
  const rubric = RUB[b.rubric] ? b.rubric : 'smeshnoe';
  if (nick.length < 2) return json({ error: 'Укажите ник.' }, 400);
  if (b.rights !== true || b.age18 !== true) return json({ error: 'Отметьте обе галочки.' }, 400);
  if (channel && !okUrl(channel)) return json({ error: 'Проверьте ссылку на канал.' }, 400);
  const f = b.file;
  if (!!f === !!link) return json({ error: 'Нужно что-то одно: файл или ссылка.' }, 400);
  if (link && !okLink(link)) return json({ error: 'Подходят только ссылки на TikTok, Instagram Reels или YouTube Shorts.' }, 400);
  let ext = null;
  if (f) {
    ext = TYPES[f.type];
    if (!ext) return json({ error: 'Подходят только файлы mp4, mov или webm.' }, 400);
    if (!(f.size > 0) || f.size > MAXB) return json({ error: 'Файл больше 100 МБ.' }, 400);
    if (!(f.duration > 0) || f.duration > MAXS + 0.5) return json({ error: 'Видео длиннее 60 секунд.' }, 400);
    if (!env.R2_ACCOUNT_ID || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) return json({ error: 'Загрузка файлов ещё не настроена. Пришлите ссылку.' }, 503);
  }
  // Turnstile
  if (!env.TURNSTILE_SECRET) return json({ error: 'Защита от спама ещё не настроена.' }, 503);
  const fd = new FormData(); fd.append('secret', env.TURNSTILE_SECRET); fd.append('response', String(b.token || ''));
  const ip = request.headers.get('cf-connecting-ip'); if (ip) fd.append('remoteip', ip);
  const tv = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd })).json();
  if (!tv.success) return json({ error: 'Проверка на робота не пройдена. Обновите страницу и попробуйте снова.' }, 403);
  if (!(await rateLimit(env, request))) return json({ error: 'Слишком много заявок. Попробуйте через час.' }, 429);

  const now = new Date();
  const id = `${now.toISOString().slice(0, 10)}-${hex(crypto.getRandomValues(new Uint8Array(6)))}`;
  const meta = {
    id, created: now.toISOString(), nick, rubric, rubric_name: RUB[rubric], desc, channel: channel || null,
    link: link || null,
    file: f ? { name: clean(f.name, 120), size: f.size, type: f.type, ext, duration: f.duration } : null,
    uploaded: f ? false : null,
    consent: { rights: true, rights_text: TXT_RIGHTS, age18: true, age18_text: TXT_AGE, at: now.toISOString() },
    country: (request.cf && request.cf.country) || null,
  };
  await env.SUBMISSIONS.put(`submissions/${id}/meta.json`, JSON.stringify(meta, null, 2), { httpMetadata: { contentType: 'application/json' } });
  if (!f) { waitUntil(notify(env, meta, null)); return json({ ok: true, id }); }
  const upload = await presignPut(env, `submissions/${id}/video.${ext}`, f.type);
  return json({ ok: true, id, upload, sig: hex(await hmac(await secretKey(env), id)) });
}
