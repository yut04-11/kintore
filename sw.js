'use strict';
// 電波がなくても開けるように、アプリのファイルの控えを端末に持つ。
// 控えをすぐ返し、裏で新しい版を取りに行く（直した版は、次に開いたときに出る）。
const CACHE_PREFIX = 'kintore-';
const CACHE_NAME = CACHE_PREFIX + 'v1';
const APP_FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

// ブラウザ側の古い控えではなく、必ずサーバーに新しい版があるかを聞く
const fetchFresh = url => fetch(url, { cache: 'no-cache' });

async function updateCache(request) {
  const response = await fetchFresh(request.url);
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request.url, response.clone());
  }
  return response;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES.map(file => new Request(file, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // 同じ github.io にある別のアプリの控えは消さない
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith(CACHE_PREFIX) && n !== CACHE_NAME).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (!cached) return updateCache(request);
    event.waitUntil(updateCache(request).catch(() => { /* 電波がないときは控えのまま使う */ }));
    return cached;
  })());
});
