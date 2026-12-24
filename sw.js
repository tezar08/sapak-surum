// Sapak service worker. SURUM ve KABUK kur.mjs tarafından doldurulur (içerik özeti): dosya değişince SW değişir,
// tarayıcı yeni SW'yi kurar, eski önbellek silinir, kullanıcı onaylayınca controllerchange ile sayfa bir kez yenilenir.
const SURUM = "77aa868c3003";
const KABUK = ["./","anons.js","app.js","ara.css","ara.js","araekran.js","ayar.js","depo.js","geo.js","hata.js","hava.js","index.html","kat.css","manifest.webmanifest","mantik.js","noral.js","poi.js","sahne.js","sayfalar.js","sesmetin.js","simge/apple-touch-180.png","simge/kategori.svg","simge/maskable-512.png","simge/pwa-192.png","simge/pwa-512.png","stil.css","surus.js","tema-erken.js","tomtom.js","vendor/core.js","vendor/maplibre-gl.css","vendor/maplibre-gl.js","veri.js","yazi/Inter-OFL.txt","yazi/InterVariable.woff2","yenilikler.json"];
const ONBELLEK = `sapak-${SURUM}`;
// cache "reload": tarayıcının HTTP önbelleğindeki eski app.js yeni sürümün kabuğuna yazılmasın.
const doldur = () => caches.open(ONBELLEK).then((c) => c.addAll(KABUK.map((u) => new Request(u, { cache: "reload" }))));
self.addEventListener("install", (e) => { e.waitUntil(doldur()); });
// Yeni sürüm kendiliğinden devralmaz: sayfa "Güncelle" hapına dokunulunca postMessage ile söyler (sürüşü yarıda kesmemek için).
self.addEventListener("message", (e) => {
  if (e.data === "skipWaiting") self.skipWaiting();
  if (e.data === "kabukYenile") e.waitUntil(doldur().then(() => e.ports[0]?.postMessage(true), () => e.ports[0]?.postMessage(false)));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("sapak-") && x !== ONBELLEK).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // harita karoları ağdan (önbelleğe alınmaz)
  if (e.request.mode === "navigate") {
    // Sayfa da kod da AYNI sürümün önbelleğinden: ağdan yeni HTML + önbellekten eski JS karışınca açılış çöküyor, Güncelle hapı hiç çıkmıyordu (iPhone 2026-12-14).
    e.respondWith(caches.match("./index.html", { cacheName: ONBELLEK }).then((r) => r || fetch(e.request)));
    return;
  }
  // Önce bu sürümün kabuğu, sonra nöral ses önbelleği (noral.js ONBELLEK ile aynı ad): yalnız sürüm önbelleğine bakınca çevrimdışı ses kırılıyordu (1.0.8-1.0.9).
  e.respondWith(caches.match(e.request, { ignoreSearch: true, cacheName: ONBELLEK }).then((r) => r || caches.match(e.request, { ignoreSearch: true, cacheName: "noral-ses-v1" })).then((r) => r || fetch(e.request)));
});
