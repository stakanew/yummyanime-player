/**
 * YummyAnime Player — CORS-прокси для Cloudflare Workers.
 * Разрешает только GET-запросы к известным зеркалам yummy-ani.me.
 */

const ALLOWED_HOSTS = new Set([
  'api.yani.tv',
  'site.yummyani.me',
  'ru.yummy-ani.me',
  'ru.yummyani.me',
  'en.yummy-ani.me',
  'yummy-ani.me',
  'yummyani.me',
  'yummyani.meme',
  'new.yummy-anime.ru',
  'yummy-anime.ru',
  'old.yummyani.me',
]);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Accept',
  'Access-Control-Max-Age': '86400',
};

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS });
    }

    if (request.method !== 'GET') {
      return json({ error: 'method not allowed' }, 405);
    }

    const url = new URL(request.url);
    const target = url.searchParams.get('url');
    if (!target) return json({ error: 'missing ?url=' }, 400);

    let targetUrl;
    try { targetUrl = new URL(target); }
    catch { return json({ error: 'invalid url' }, 400); }

    if (targetUrl.protocol !== 'https:' && targetUrl.protocol !== 'http:') {
      return json({ error: 'bad protocol' }, 400);
    }
    if (!ALLOWED_HOSTS.has(targetUrl.hostname)) {
      return json({ error: 'host not allowed: ' + targetUrl.hostname }, 403);
    }

    let upstream;
    try {
      upstream = await fetch(targetUrl.href, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'YummyAnimePlayer/1.0 (+https://github.com/)',
        },
      });
    } catch (e) {
      return json({ error: 'upstream fetch failed', detail: String(e) }, 502);
    }

    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        ...CORS,
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
        'Cache-Control': 'public, max-age=60',
      },
    });
  },
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}