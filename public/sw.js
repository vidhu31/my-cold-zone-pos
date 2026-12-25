const STATIC_CACHE = "mcz-pos-static-v2";
const PAGE_CACHE = "mcz-pos-pages-v2";
const KEEP_CACHES = new Set([STATIC_CACHE, PAGE_CACHE]);

const STATIC_ASSETS = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !KEEP_CACHES.has(key)).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API calls or auth endpoints so prices, stock, and bills stay live.
  if (url.pathname.startsWith("/api/")) return;

  // Cache static app icons (cache-first).
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
    return;
  }

  // Cache hashed Next.js JS/CSS assets (stale-while-revalidate) so POS reloads offline.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((response) => {
              if (response.ok) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
    return;
  }

  // Network-first for page navigations; cache the POS home screen for offline reopen.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !response.redirected && url.pathname === "/") {
            const copy = response.clone();
            caches.open(PAGE_CACHE).then((cache) => cache.put("/", copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedPos = await caches.match("/");
          if (cachedPos) return cachedPos;

          return new Response(
            `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>My Cold Zone — Offline</title>
  <style>
    body { font-family: system-ui, sans-serif; display: flex; min-height: 100dvh; margin: 0; align-items: center; justify-content: center; background: #f8fafc; color: #0f172a; padding: 24px; text-align: center; }
    .card { max-width: 360px; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); }
    button { margin-top: 16px; background: #0f4c81; color: #fff; border: 0; border-radius: 10px; padding: 12px 20px; font-size: 15px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1 style="margin:0 0 8px;font-size:20px;">Connection Lost</h1>
    <p style="margin:0;color:#475569;font-size:14px;">Open My Cold Zone once while connected to Wi-Fi so it can work offline on this tablet.</p>
    <button onclick="location.reload()">Retry</button>
  </div>
</body>
</html>`,
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            }
          );
        })
    );
  }
});
