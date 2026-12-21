/* سند — service worker: HTML دايماً من الشبكة، والصور والملفات من الكاش */
var VER = 'sanad-2026-12-21-1';

self.addEventListener('install', function (e) {
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (k) { return k === VER ? null : caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener('message', function (e) {
  if (e.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var isHTML = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').indexOf('text/html') >= 0;

  if (isHTML) {
    e.respondWith((async function () {
      try {
        var fresh = await fetch(req, { cache: 'no-store' });
        try {
          var c = await caches.open(VER);
          c.put(req, fresh.clone());
        } catch (_) {}
        return fresh;
      } catch (_) {
        var c2 = await caches.open(VER);
        var hit = await c2.match(req);
        return hit || new Response('<!doctype html><meta charset="utf-8"><title>سند</title><p style="font-family:sans-serif;padding:24px">مفيش نت دلوقتي. جرّب تاني.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  e.respondWith((async function () {
    var c = await caches.open(VER);
    var hit = await c.match(req);
    if (hit) {
      fetch(req).then(function (r) { if (r && r.ok) c.put(req, r.clone()); }).catch(function () {});
      return hit;
    }
    var r = await fetch(req);
    if (r && r.ok && new URL(req.url).origin === location.origin) c.put(req, r.clone());
    return r;
  })());
});
