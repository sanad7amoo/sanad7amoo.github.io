/* سند — service worker: يخزّن قشرة التطبيق عشان يفتح من غير نت بعد أول زيارة */
var VER = 'sanad-2026-12-26-6';

var SHELL = [
  '/app/', '/app/index.html',
  '/app/explore.html', '/app/search.html', '/app/map.html', '/app/category.html', '/app/shop.html',
  '/app/cart.html', '/app/orders.html', '/app/track.html',
  '/app/account.html', '/app/favs.html', '/app/notifications.html',
  '/app/ask.html', '/app/ride.html',
  '/app/app.css', '/app/shop.css', '/app/app.js', '/app/common.js', '/app/install.js', '/app/search.js', '/app/shop.js', '/app/map.js',
  '/fonts/fonts.css',
  '/fonts/tajawal-400.woff2', '/fonts/tajawal-500.woff2', '/fonts/tajawal-700.woff2',
  '/fonts/tajawal-800-ar.woff2', '/fonts/tajawal-900-ar.woff2',
  '/fonts/almarai-700.woff2', '/fonts/almarai-800.woff2',
  '/logo-128.png', '/icons/apple-touch-180.png', '/favicon.ico'
];

var OFFLINE = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"><title>سند</title>' +
  '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;' +
  'background:#14224A;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px">' +
  '<div><div style="font-size:22px;font-weight:800">مفيش نت دلوقتي</div>' +
  '<p style="opacity:.75;font-size:15px;line-height:1.8;margin-top:10px">سند محتاج اتصال عشان يجيب المحلات والأرقام. جرّب تاني بعد شوية.</p></div></body></html>';

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(VER).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }));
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

function offlinePage() {
  return new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  var sameOrigin = url.origin === location.origin;

  /* الصفحات: من الشبكة الأول، ولو مفيش نت من الكاش */
  var isHTML = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').indexOf('text/html') >= 0;
  if (isHTML) {
    e.respondWith((async function () {
      var cache = await caches.open(VER);
      try {
        var fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(function () {});
        return fresh;
      } catch (_) {
        var hit = await cache.match(req, { ignoreSearch: true });
        return hit || (sameOrigin ? (await cache.match('/app/')) : null) || offlinePage();
      }
    })());
    return;
  }

  /* ملفات الموقع: من الكاش الأول (سريع) وبنحدّثها في الخلفية */
  if (sameOrigin) {
    e.respondWith((async function () {
      var cache = await caches.open(VER);
      var hit = await cache.match(req, { ignoreSearch: true });
      if (hit) {
        fetch(req).then(function (r) { if (r && r.ok) cache.put(req, r.clone()); }).catch(function () {});
        return hit;
      }
      try {
        var r = await fetch(req);
        if (r && r.ok) cache.put(req, r.clone()).catch(function () {});
        return r;
      } catch (_) {
        return new Response('', { status: 504 });
      }
    })());
    return;
  }

  /* بيانات سند (Supabase): من الشبكة، ولو مفيش نت آخر نسخة متخزنة */
  e.respondWith((async function () {
    var cache = await caches.open(VER);
    try {
      var r = await fetch(req);
      if (r && r.ok) cache.put(req, r.clone()).catch(function () {});
      return r;
    } catch (_) {
      var hit = await cache.match(req);
      if (hit) return hit;
      return new Response('{"offline":true}', { status: 503, headers: { 'Content-Type': 'application/json' } });
    }
  })());
});
