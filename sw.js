// Bewaart de app op het toestel, zodat hij zonder internet werkt. Verhoog VERSIE bij elke uitgave.
const VERSIE = "golf-v11";
const BESTANDEN = ["./", "index.html", "style.css", "manifest.webmanifest", "data/baan.json", "iconen/icoon-192.png", "iconen/icoon-512.png",
  ...["app", "analyse", "boek", "cijfers", "extra", "geo", "gps", "horloge", "hulp", "kaart", "opslag", "reken", "ronde-extra", "raad", "gemak", "puttmat", "vorm", "slim", "speel", "sync", "terugblik", "wind", "winter"].map((n) => `js/${n}.js`)];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSIE).then((c) => c.addAll(BESTANDEN.map((b) => new Request(b, { cache: "reload" })))).then(() => self.skipWaiting())));
// Alleen eigen oude versies opruimen: de schaaktrainer staat op hetzelfde adres.
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((n) => Promise.all(n.filter((x) => x.startsWith("golf-") && x !== VERSIE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSIE).then(async (c) => {
    const r = await c.match(e.request, { ignoreSearch: true });
    if (r) return r;
    const vers = await fetch(e.request);
    if (vers.ok) c.put(e.request, vers.clone());
    return vers;
  }));
});
// Een andere app op dit adres kan onze opslag wissen; de app vraagt daarom bij het openen om hem aan te vullen.
self.addEventListener("message", (e) => {
  if (e.data === "vul-aan") e.waitUntil(caches.open(VERSIE).then(async (c) => { for (const b of BESTANDEN) if (!(await c.match(b))) await c.add(b).catch(() => {}); }));
});
