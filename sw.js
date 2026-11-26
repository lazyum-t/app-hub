const CACHE_NAME = 'app-hub-v20261126-203800';
const CORE_ASSETS = ['./', './index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 外部APIや version.json / apps.json / キャッシュ貫通クエリ(?_v=) は常に Network Only
  if (
    url.origin !== self.location.origin ||
    url.pathname.endsWith('/version.json') ||
    url.pathname.endsWith('/apps.json') ||
    url.searchParams.has('_v')
  ) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // 静的アセットは Stale-While-Revalidate（0msキャッシュ即起動＋裏で最新化）
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const networkPromise = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        })
        .catch(() => null);

      return cached || (await networkPromise) || new Response('Offline', { status: 503 });
    })
  );
});
