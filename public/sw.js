/* Food Planks PWA service worker. Spec §9.4 + §8.2 offline tolerance.
 * Deliberately narrow: only static/PWA shell assets are cached. Admin pages and
 * every /api/ response always go to the network so server auth + auditing apply. */
const CACHE = "foodplanks-data-v2";
const SHELL = [
  "/login",
  "/privacy",
  "/manifest.webmanifest",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg",
];

function cacheable(pathname) {
  if (pathname.startsWith("/api/")) return false;
  if (pathname.startsWith("/_next/")) return false;
  // Never cache authenticated pages (they contain personal data).
  if (pathname.startsWith("/entry")) return false;
  if (pathname.startsWith("/customers") || pathname.startsWith("/dashboard")) return false;
  if (["/staff", "/import", "/reports", "/settings", "/audit", "/capture"].includes(pathname)) return false;
  if (pathname.startsWith("/q/")) return false;
  return SHELL.includes(pathname) || pathname.startsWith("/icons/");
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // never cache action POSTs
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (!cacheable(url.pathname)) return; // network only: no sensitive caching

  // Network-first, cache fallback for the offline staff form.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("/login"))),
  );
});
