// Lets the /offline page open without internet. It never stores signed-in pages or API answers:
// chapters a student saves are kept separately, in IndexedDB, by the page itself.
const CACHE = "jee-offline-v1";

async function store() {
  const page = await fetch("/offline", { credentials: "omit", cache: "no-store" });
  if (!page.ok) return;
  const html = await page.clone().text();
  const urls = new Set([...html.matchAll(/\/_next\/static\/[^"'\\\s<>]+?\.(?:js|css|woff2)(?:\?[^"'\\\s<>)]*)?/g)].map((m) => m[0]));
  const cache = await caches.open(CACHE);
  for (const css of [...urls].filter((u) => u.split("?")[0].endsWith(".css"))) {
    const res = await fetch(css);
    for (const m of (await res.text()).matchAll(/url\(([^)]+)\)/g)) {
      const u = new URL(m[1].replace(/["']/g, ""), new URL(css, location.origin));
      if (u.origin === location.origin && u.pathname.endsWith(".woff2")) urls.add(u.pathname);
    }
  }
  const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
  await cache.addAll([...urls].filter((u) => !have.has(u.split("?")[0])));
  await cache.put("/offline", page); // last, so an old page is replaced only once all its files are here
  for (const r of await cache.keys()) { const p = new URL(r.url); if (p.pathname !== "/offline" && !urls.has(p.pathname) && !urls.has(p.pathname + p.search)) await cache.delete(r); }
}

self.addEventListener("install", (e) => e.waitUntil(store().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => { if (e.data === "refresh") e.waitUntil(store().catch(() => {})); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(async () => (await caches.match("/offline")) || Response.error()));
  else if (url.pathname.startsWith("/_next/static/")) e.respondWith(fetch(e.request).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
