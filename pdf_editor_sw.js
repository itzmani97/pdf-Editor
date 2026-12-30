const CACHE_NAME = "pdf-editor-pwa-v4";
const APP_SHELL = [
  "./pdf_editor.html",
  "./pdf_editor_manifest.json",
  "./pdf_editor_icon_192.png",
  "./pdf_editor_icon_512.png",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
  "https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js",
  "https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js",
  "https://cdn.jsdelivr.net/npm/node-forge@1.3.1/dist/forge.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        APP_SHELL.map((url) => cache.add(url).catch(() => null))
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const reqUrl = new URL(event.request.url);
  // Only handle same-origin or known PDF/font CDNs
  const isKnownCdn =
    reqUrl.origin === self.location.origin ||
    reqUrl.hostname.includes("cdnjs.cloudflare.com") ||
    reqUrl.hostname.includes("unpkg.com") ||
    reqUrl.hostname.includes("cdn.jsdelivr.net") ||
    reqUrl.hostname.includes("fonts.googleapis.com") ||
    reqUrl.hostname.includes("fonts.gstatic.com");

  if (!isKnownCdn) return;

  // Network-first for same-origin HTML so updates ship immediately when online, offline falls back to cache
  if (reqUrl.origin === self.location.origin && (event.request.mode === "navigate" || reqUrl.pathname.endsWith(".html"))) {
    event.respondWith(
      fetch(event.request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkRes;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((networkRes) => {
          if (networkRes && (networkRes.status === 200 || networkRes.type === "opaque")) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkRes;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
