// Sapak service worker. SURUM ve KABUK kur.mjs tarafından doldurulur (içerik özeti): dosya değişince SW değişir,
// tarayıcı yeni SW'yi kurar, eski önbellek silinir, kullanıcı onaylayınca controllerchange ile sayfa bir kez yenilenir.
const SURUM = "a684068cc3a1";
const KABUK = ["./","akilli.js","akis.js","anons.js","app.js","ara.css","ara.js","arac.js","arac/hatchback-kucuk-boya.webp","arac/hatchback-kucuk.webp","arac/kamyonet-kucuk-boya.webp","arac/kamyonet-kucuk.webp","arac/sedan-kucuk-boya.webp","arac/sedan-kucuk.webp","arac/spor-kucuk-boya.webp","arac/spor-kucuk.webp","arac/suv-kucuk-boya.webp","arac/suv-kucuk.webp","arac/tablo.json","arac/taksi-kucuk.webp","araekran.js","ayar.js","banka.js","depo.js","dizin.js","geo.js","hata.js","hava.js","index.html","jest.js","kamera.json","kat.css","levha.js","manifest.webmanifest","mantik.js","poi.js","sahne.js","sayfa.js","sayfalar.js","ses/erkek.json","ses/kadin.json","sesmetin.js","simge/kategori.svg","simge/sapak-180.png","simge/sapak-192.png","simge/sapak-512.png","simge/sapak-maskable-512.png","stil.css","sure.js","surus.css","surus.js","tema-erken.js","tomtom.js","vendor/core.js","vendor/maplibre-gl.css","vendor/maplibre-gl.js","veri.js","yazi/Overpass-OFL.txt","yazi/overpass-latin-400.woff2","yazi/overpass-latin-600.woff2","yazi/overpass-latin-700.woff2","yazi/overpass-latin-ext-400.woff2","yazi/overpass-latin-ext-600.woff2","yazi/overpass-latin-ext-700.woff2","yedek.js","yenilikler.json","yol.js","yol/manifest.json","yolcizim.js","yolda.js","yolesle.js","yolgor.js","yolisci.js","yolpencere.js"];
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
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => (x.startsWith("sapak-") && x !== ONBELLEK) || x === "noral-ses-v1").map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // harita karoları ağdan (önbelleğe alınmaz)
  if (e.request.mode === "navigate") {
    // Sayfa da kod da AYNI sürümün önbelleğinden: ağdan yeni HTML + önbellekten eski JS karışınca açılış çöküyor, Güncelle hapı hiç çıkmıyordu (iPhone 2026-12-14).
    e.respondWith(caches.match("./index.html", { cacheName: ONBELLEK }).then((r) => r || fetch(e.request)));
    return;
  }
  if (/\/arac\/[a-z]+(-boya)?\.webp$/.test(u.pathname)) { // seçilen aracın kareleri ilk kullanımda iner, sonra çevrimdışı da durur
    e.respondWith(caches.open("arac-kareleri-v1").then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((y) => { if (y.ok) e.waitUntil(c.put(e.request, y.clone())); return y; }))));
    return;
  }
  if (/\/yerler-[0-9a-f]+\.txt$/.test(u.pathname)) { // arama dizini: bir kez iner, çevrimdışı da durur; yenisi gelince eskisi silinir
    e.respondWith(caches.open("yer-dizini-v1").then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((y) => { if (y.ok) { const k = y.clone(); e.waitUntil(c.keys().then((l) => Promise.all(l.map((x) => c.delete(x)))).then(() => c.put(e.request, k))); } return y; }))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true, cacheName: ONBELLEK }).then((r) => r || fetch(e.request))); // ses paketi kabukta yok: banka.js kendi önbelleğinde tutar
});
