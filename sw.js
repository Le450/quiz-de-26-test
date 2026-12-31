/* MON D.E : fonctionne hors-ligne. Réseau d'abord ; si rien n'arrive en 3,5 secondes, la version enregistrée s'affiche. */
const CACHE = "mdetest-v3", PRE = "mdetest-", PAGE = "index-test.html", WAIT = 3500;
const FILES = ["manifest-test.webmanifest", "icon-test-192.png", "icon-test-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add(PAGE).then(() => Promise.all(FILES.map(f => c.add(f).catch(() => {}))))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE && x.indexOf(PRE) === 0).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || r.headers.has("range") || new URL(r.url).origin !== location.origin) return;
  const nav = r.mode === "navigate";
  const saved = () => caches.open(CACHE).then(c => c.match(r, { ignoreSearch: nav }).then(m => m || (nav ? c.match(PAGE) : undefined)));
  const net = fetch(r).then(res => {
    if (res && res.ok && res.type === "basic" && res.status === 200) {
      const copy = res.clone();
      /* la nouvelle version est gardée pour la prochaine ouverture, même si elle arrive tard */
      return { res, put: caches.open(CACHE).then(c => c.put(nav ? PAGE : r, copy)).catch(() => {}) };
    }
    return { res, put: null };
  });
  e.waitUntil(net.then(x => x.put, () => {}));
  const late = new Promise(ok => setTimeout(ok, WAIT)).then(saved).then(m => m || net.then(x => x.res));
  e.respondWith(Promise.race([net.then(x => x.res), late]).catch(() => saved().then(m => m || Response.error())));
});
