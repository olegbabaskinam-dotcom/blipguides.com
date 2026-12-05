// Blip Guides — публичные настройки формы (ключ сайта Turnstile задаётся переменной TURNSTILE_SITEKEY в Cloudflare Pages).
export function onRequestGet({ env }) {
  return new Response(JSON.stringify({ turnstile: env.TURNSTILE_SITEKEY || '' }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
