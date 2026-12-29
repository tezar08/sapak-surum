// Sapak PWA: tek sayfa. Sürüş kararı ortak Kotlin core'dan (window.core, PwaKopru.kt); burada yalnız ekran, konum ve ses.
// Ekranlar onaylı telefon tasarımından (stil.css, sayfalar.js): açılış, rota seçimi, sürüş, Yerler, Profil, Ayarlar.
import { hataDinle, hatalar } from "./hata.js";
import { ORNEK_ROTALAR } from "./veri.js";
import { Ses } from "./anons.js";
import { rotadaKes, uzunluk, mesafe, aciFark } from "./geo.js";
import { Akis, bakisSapmasi, egim } from "./akis.js";
import { binaSaydam, yolKur } from "./yolcizim.js";
import { AracIsaret, ARACLAR, RENKLER, kucukCiz } from "./arac.js";
import { YolGorunum, yolSil } from "./yolgor.js";
import { kisalt, levhaOku, adYaz } from "./levha.js";
import { ARAC_URL, ISPARK_URL } from "./ayar.js";
import { yogunCizgi, yogunMetre, anaYol, rotaSeridi, nedenMetni, cizgiVeri, cokCizgiVeri, kullaniciJesti, kumulatif, noktaIndeksi, gecerliSinir, asimMi, uyariZamani, ZAYIF_KONUM_M, metrePiksel0, geceMi, manevraMetni, konumdanHiz, rotaSatirlari, farkMetni, yolMaliyeti, ayarSayi, cikisZamani, departAtYaz } from "./mantik.js";
import { rotaHavasi, havaMetni, HAVA_AD } from "./hava.js"; import { cikisSaatleri, enIyiCikis, havaliSure } from "./sure.js";
import { rotalariCoz } from "./tomtom.js";
import { aramaKur } from "./araekran.js";
import { yedekYaz, yedekYukle } from "./yedek.js";
import { rotadaKameralar, siradakiKamera, isparkCoz, bosMetni, yakinOtopark, yolBirlestir } from "./yolda.js";
import { bilinenHedef, gecmisEkle, hizliYol, ayniYol, HIZLI } from "./akilli.js";
import { ayarYukle, ayarKaydet, ayrintiDuzeyi, oku, yaz, sonEkle, favoriYaz, oneAl, simgeOner, YER_SIMGE, istatistikEkle, ayAnahtari, yenilikGoster, gorulenSurum, parkYer, surusKaydi, surusTeklifi, yerMi } from "./depo.js";
import { kabaKonum, sapmaKarari, DurusIzleyici, varisSesiGerek, isaretKonumu, KonumBekcisi, kalanSure, aracGetir } from "./surus.js";
import * as poi from "./poi.js";
import { sahneUygula, bina3bAc } from "./sahne.js";
import { AILE } from "./ara.js";
import { sayfaKur } from "./sayfa.js";
import { kenarGeri, satirKaydir, asagiKapat, yanaGec, uzunBas, geriTusu, kopya, sur } from "./jest.js";
import { ikon, adresKisa, ayarlarHtml, profilHtml, yerlerHtml, yerKaro, e, yenilikAcilis } from "./sayfalar.js";

const GERCEK = !!ARAC_URL; // araç adresi varsa gerçek yol verisi; yoksa örnek veri modu

hataDinle();
const $ = (id) => document.getElementById(id);
const param = new URLSearchParams(location.search);
const ls = localStorage;
const izleme = { haritaHazir: false, rotaCizildi: false, rotaOge: -1, takip: true, ani: null, anonslar: [], kaynak: null, swKayitli: false, hatalar };
window.__sapak = izleme; // duman testinin okuduğu durum (konum/anahtar içermez)

// --- Durum: ayar + yerel veri (tek kaynak localStorage) ---
const ayar = ayarYukle(ls);
const tekYer = (k) => { const y = oku(ls, k, null); return yerMi(y) ? y : null; }, yerler = { ev: tekYer("sapak.ev"), is: tekYer("sapak.is"), son: oku(ls, "sapak.son", []).filter(yerMi), kayit: oku(ls, "sapak.kayit", []).filter(yerMi), park: ((y) => (Number.isFinite(y?.lat) && Number.isFinite(y?.lon) ? y : null))(oku(ls, "sapak.park", null)) };
let ist = oku(ls, "sapak.ist", { km: 0, surus: 0, ay: {} });
const profil = oku(ls, "sapak.profil", { ad: "", arac: "" });
const kaydet = () => ayarKaydet(ls, ayar);
// Park ettiğim yer: haritada küçük P (arama sonucu simgesiyle aynı .kat.igne, otopark glifi). Yalnız yerelde; tek kayıt.
let parkMarker = null;
function parkCiz() {
  parkMarker?.remove(); parkMarker = null;
  if (!yerler.park) return;
  const el = document.createElement("div"); el.className = "park-isaret"; el.setAttribute("aria-label", "Park ettiğim yer");
  el.innerHTML = '<span class="p-levha" aria-hidden="true">P</span>';
  parkMarker = new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -4] }).setLngLat([yerler.park.lon, yerler.park.lat]).addTo(harita);
}
function parkYaz(p) { yerler.park = p; if (p) yaz(ls, "sapak.park", p); else ls.removeItem("sapak.park"); parkCiz(); }
let mod = "acilis", sayfa = null, ayarAlt = null, yerMenu = -1, aktifMod = ayar.mod; // mod: acilis | yer | rotalar | surus
const bilgi = { surum: null, yenilikler: [], onbellekMB: null, guncelleme: null, lisansAcik: false, eskiKurulum: document.documentElement.classList.contains("eski-kurulum") };
let onayli = false, bekleyenSw = null; // indirilmiş ama devralmamış yeni service worker (ortadaki pencere)

// --- Tema: Sistem / Açık / Koyu ---
const STIL = "https://tiles.openfreemap.org/styles/liberty"; // açık/koyu fark sahne.js paletinden gelir
const temaParam = ["acik", "koyu"].includes(param.get("tema")) ? param.get("tema") : null; // test/kıyas: ?tema=acik|koyu (kaydedilmez)
// "Otomatik" = gün doğumu/batımı (konum varsa onun, yoksa İstanbul); sistem temasına bakılmaz. ?simdi=ISO yalnız test içindir.
const sonYer = oku(ls, "sapak.sonKonum", null), sonYerVar = Number.isFinite(sonYer?.[0]) && Number.isFinite(sonYer?.[1]); // son bilinen konum yalnız bu telefonda: açılış oradan başlar
let temaKonum = sonYerVar ? sonYer : [41.01, 28.97], sonYerMs = -1e9;
/** Konum geldi: tema güneşi + sonraki açılışın başlangıcı (30 sn'de bir yazılır, ~11 m yuvarlanır). */
function yerYaz(lat, lon) {
  temaKonum = [lat, lon];
  if (performance.now() - sonYerMs < 30000) return;
  const ilk = !(sonYerMs > 0); sonYerMs = performance.now(); try { yaz(ls, "sapak.sonKonum", [Number(lat.toFixed(4)), Number(lon.toFixed(4))]); } catch { /* depo dolu: yalnız açılış kolaylığı */ }
  if (ilk && sayfa === "yerler") sayfaCiz(); // uzaklıklar konum gelince yazılır
}
const simdi = () => (param.get("simdi") ? new Date(param.get("simdi")) : new Date());
const etkinTema = () => temaParam || (ayar.tema === "sistem" ? (geceMi(simdi(), temaKonum[0], temaKonum[1]) ? "koyu" : "acik") : ayar.tema);
const renk = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
let haritaStil = etkinTema();
document.documentElement.dataset.tema = haritaStil;
/** Ayarlar › Büyük yazı (surus.css [data-yazi]). */
function yaziUygula() { document.documentElement.dataset.yazi = ayar.buyukYazi ? "buyuk" : "normal"; }
function temaUygula() {
  const t = document.documentElement.dataset.tema = etkinTema();
  if (!temaParam) try { ls.setItem("sapak.temaSon", t); } catch { /* depo dolu/kapalı: tema-erken.js sistem temasına düşer */ }
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = renk("--zemin"); }); globalThis.SapakAndroid?.tema(renk("--zemin"), renk("--beton"), document.documentElement.dataset.tema === "acik"); // kenarlar uygulama temasında (telefonun teması değil)
  if (harita && haritaStil !== etkinTema()) { haritaStil = etkinTema(); harita.setStyle(STIL); }
}

// iOS 26 ana ekran uygulamasında 100dvh/fixed kısa kalabilir (WebKit 316008): yükseklik gerçek innerHeight ile yazılır.
// iOS ana ekran uygulamasında innerHeight ekrandan ~49 pt kısa kalıyor (2026-12-14, alt gri bant 2. kez). Tam ekran kabukta gerçek yükseklik
// ekranın kendisi (yalnız ≤80 pt açık kapatılır; büyük fark = klavye/iPad pencere, innerHeight kalır): dikeyde screen.height, yatayda screen.width (iOS screen.* dönmez). Hangisi büyükse o (klavye açılışında küçülme yok).
// --- Harita (MapLibre GL JS + OpenFreeMap, anahtarsız) ---
let rota = GERCEK ? null : ORNEK_ROTALAR[0], liste = [], surus = null, varildi = false, toplamM = 0;
const harita = new maplibregl.Map({ container: "harita", style: STIL, ...(GERCEK && sonYerVar ? { center: [sonYer[1], sonYer[0]], zoom: 16, pitch: 45 } : { center: [29.017, 41.033], zoom: 13.5 }), maxPitch: 70, attributionControl: false });
// Grafik bağlamı kaybı (iPhone arka plan/bellek baskısı): MapLibre o arada style'ı null yapar, dönüşte bizim katmanları da içeren
// kopyayı yükler ve style.load kurulumu "Source already exists" ile yarıda kalır. Arada erişim boş döner, dönüşte temiz stil kurulur.
for (const [ad, bos] of [["getSource"], ["getLayer"], ["querySourceFeatures", []], ["setPaintProperty"], ["setLayoutProperty"]]) {
  const asil = harita[ad].bind(harita); harita[ad] = (...a) => harita.style ? asil(...a) : bos;
}
harita.on("webglcontextrestored", () => harita.setStyle(STIL, { diff: false }));
// Atıf (OSM lisansı): sol altta küçük soluk metin; dokununca tam atıf açılır/kapanır.
izleme.gorunum = () => ({ z: harita.getZoom(), pitch: harita.getPitch(), bearing: harita.getBearing() });
izleme.konumdaPx = () => { if (!puckSon) return null; const p = harita.project(puckSon), k = harita.getContainer(); return Math.round(Math.hypot(p.x - k.clientWidth / 2, p.y - k.clientHeight / 2)); }; // test: konum noktasının harita ortasına uzaklığı (koordinat vermez)
izleme.isaretFarkM = (lat, lon) => (puckSon ? Math.round(mesafe([puckSon[1], puckSon[0]], [lat, lon])) : null); // test: işaretin verilen noktaya uzaklığı
izleme.trafik = () => !!harita.getLayer("trafik") && !!harita.getSource("trafik"); // test: trafik katmanı var mı
izleme.katmanlar = () => harita.getStyle().layers.map((l) => l.id); // test: katman sırası (rota POI altında)
izleme.yol = () => ({ acik: yolGor.acik, sayi: yolGor.sayi, ayrinti: yolGor.son?.ayrinti ?? null, oturan: yolGor.son?.yol ?? null, sure: yolGor.son?.sure ?? null, kaynak: akis.kaynak, hata: yolGor.hata ?? null, yogun: [...new Set(harita.querySourceFeatures("yol-alan").filter((f) => f.properties.t === "hali").map((f) => f.properties.d))].sort() }); // test: gerçek yol yüzeyinin durumu
izleme.rotaOpaklik = () => ["rota", "rota-kenar"].map((id) => harita.getPaintProperty(id, "line-opacity")); // test: varışta 0,25
izleme.kadraj = (g) => harita.jumpTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, ...g }); // test: kadraj
izleme.katman = (id) => harita.getLayoutProperty(id, "visibility") ?? "visible"; // test: çizgi katmanı görünürlüğü // test: açılış görünümü (konum içermez)
/** Rotanın ucu: varılacak yer iğnesi (rota seçimi ve sürüş). */
let uc = null;
function ucYaz(p) {
  const ad = hedef?.ad?.split(",")[0] ?? "", an = p ? `${p}|${ad}` : ""; if (uc?.an === an) return; uc?.remove(); uc = null; if (!p) return;
  const el = document.createElement("div"), s = hedef?.simge ?? simgeOner(ad); el.className = `uc${mod === "surus" ? " adsiz" : ""}`; // tür biliniyorsa onun rengi ve simgesi, yoksa yer iğnesi: konum noktasına benzemez
  el.innerHTML = `<span class="kat igne"${s ? ` data-aile="${AILE[s]}"` : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#k-${s ?? "yer"}"/></svg></span><b></b>`; el.lastChild.textContent = ad;
  uc = new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -3] }).setLngLat([p[1], p[0]]).addTo(harita); uc.an = an;
}
let yogunR = null; // sürüşte taze sorulan rotanın trafiği: { rota, r, basM }
/** Trafik yoğunluğu rota çizgisinin üstünde renkle: yavaş turuncu, sıkışık kırmızı, çok sıkışık koyu kırmızı (seçili olmayan yollarda soluk). */
const yogunVeri = (m) => yogunCizgi(aktifMod !== "car" || !rota ? [] : [...(mod === "surus" ? [] : liste.filter((r) => r !== rota).map((r) => ({ r, alt: true }))), yogunR?.rota === rota ? { r: yogunR.r, m: m - yogunR.basM } : { r: rota, m }], mesafe);
const yogunYaz = (m = 0) => harita.getSource("yogun")?.setData(yogunVeri(m));
izleme.yogunluk = () => { const o = harita.querySourceFeatures("yogun"), d = (a) => [...new Set(o.filter((f) => f.properties.alt === a).map((f) => f.properties.d))].sort(); return { ana: d(false), alt: d(true), katman: ["rota-yogun", "alt-yogun"].every((k) => harita.getLayer(k) && izleme.katman(k) === "visible") }; }; // test: haritadaki trafik renkleri
/** İğne, adı ve başlangıç noktası yer adlarının üstüne binmez: o yerde harita yazısı çizilmez. */
const ucBosVeri = (n) => ({ type: "FeatureCollection", features: !n || mod === "surus" ? [] : [{ ...nokta(n.at(-1)), properties: { i: "bos-uc" } }, { ...nokta(n[0]), properties: { i: "bos-bas" } }, ...balonlar.filter((o) => !o.sarmal.hidden).map((o) => { const q = o.m.getLngLat(); return { ...nokta([q.lat, q.lng]), properties: { i: "bos-balon" } }; })] });
function rotaYaz(nokta, m = 0) { yogunYaz(m); ucYaz(nokta?.at(-1)); harita.getSource("uc-bos")?.setData(ucBosVeri(nokta)); izleme.rotaIlk = nokta?.[0] ?? null; const v = cizgiVeri(nokta); izleme.rotaOge = v.features.length; harita.getSource("rota")?.setData(v); }
const altYaz = () => harita.getSource("alt")?.setData(cokCizgiVeri(liste.filter((r) => r !== rota).map((r) => r.nokta)));
const nokta = ([la, lo]) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lo, la] } });
// Çizgi genişlikleri zoom ile üstel ölçeklenir (DETAY mikro: z12 0,6 · z16 1 · z19 1,6).
const genis = (w) => ["interpolate", ["exponential", 1.5], ["zoom"], 12, w * 0.6, 16, w, 19, w * 1.6];
// Yürüyüş noktası: halka (hw) + dolgu (r); 2x çözünürlük.
function noktaResmi(ad, r, dolgu, halka, hw) {
  if (harita.hasImage(ad)) harita.removeImage(ad);
  const n = Math.ceil((r + hw) * 4) + 2, cv = document.createElement("canvas"); cv.width = cv.height = n; const g = cv.getContext("2d");
  g.beginPath(); g.arc(n / 2, n / 2, (r + hw) * 2, 0, 7); g.fillStyle = halka; g.fill(); g.beginPath(); g.arc(n / 2, n / 2, r * 2, 0, 7); g.fillStyle = dolgu; g.fill();
  harita.addImage(ad, g.getImageData(0, 0, n, n), { pixelRatio: 2 });
}
function katmanlar() {
  const kat = harita.getStyle().layers, bina = kat.findLastIndex((l) => l.type === "fill-extrusion"), yazi = kat.find((l, i) => i > bina && l.type === "symbol" && l.layout?.["text-field"])?.id;
  const ekle = (l) => harita.addLayer(l, yazi ?? (harita.getLayer(poi.ROTA_ALTI) ? poi.ROTA_ALTI : undefined)); // çizgiler sokak adlarının ve POI sembollerinin altında: rotanın üstündeki yolun adı okunur
  const cizgi = { "line-cap": "round", "line-join": "round" };
  harita.addSource("alt", { type: "geojson", data: cokCizgiVeri(liste.filter((r) => r !== rota).map((r) => r.nokta)) });
  harita.addSource("rota", { type: "geojson", data: cizgiVeri(rota?.nokta) });
  noktaResmi("yaya-nokta", 4, renk("--p-rota"), renk("--puck-kenar"), 2); noktaResmi("alt-nokta", 3.5, renk("--p-gri-rota"), renk("--p-gri-kenar"), 2);
  harita.addSource("yogun", { type: "geojson", data: yogunVeri(izleme.ani?.ilerlemeM && mod === "surus" ? izleme.ani.ilerlemeM : 0) });
  const yogunRenk = (e) => ({ "line-color": ["match", ["get", "d"], 1, renk(`--yavas${e}`), 2, renk(`--yogun${e}`), renk(`--tikali${e}`)] }), duz = { "line-cap": "butt", "line-join": "round" }; // düz uç: renk tam değiştiği yerde değişir
  const boyut = ["interpolate", ["linear"], ["zoom"], 14, 0.7, 17, 1, 19, 1.25];
  const sembol = { "symbol-placement": "line", "symbol-spacing": 13, "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-pitch-alignment": "map", "icon-rotation-alignment": "map", "icon-size": boyut };
  const sol = { "line-opacity-transition": { duration: 200 } };
  ekle({ id: "alt-kenar", type: "line", source: "alt", layout: cizgi, paint: { "line-color": renk("--p-gri-kenar"), "line-width": genis(11), ...sol } });
  ekle({ id: "alt", type: "line", source: "alt", layout: cizgi, paint: { "line-color": renk("--p-gri-rota"), "line-width": genis(7), ...sol } });
  ekle({ id: "alt-yogun", type: "line", source: "yogun", filter: ["get", "alt"], layout: duz, paint: { ...yogunRenk("-alt"), "line-width": genis(7) } }); // seçili yolun ALTINDA: aynı yoldan giden bölüm seçili yolu boyamaz
  ekle({ id: "alt-nokta", type: "symbol", source: "alt", layout: { ...sembol, "icon-image": "alt-nokta" }, paint: { "icon-opacity-transition": { duration: 200 } } });
  ekle({ id: "rota-hale", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota-golge"), "line-width": genis(22), "line-opacity": 0.35, "line-blur": 8 } });
  ekle({ id: "rota-kenar", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota-kenar"), "line-width": genis(16) } });
  ekle({ id: "rota", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota"), "line-width": genis(10) } });
  ekle({ id: "rota-yogun", type: "line", source: "yogun", filter: ["!", ["get", "alt"]], layout: { ...duz, "line-sort-key": ["get", "d"] }, paint: { ...yogunRenk(""), "line-width": genis(10) } });
  ekle({ id: "rota-orta", type: "line", source: "rota", layout: { "line-cap": "butt", "line-join": "round" }, paint: { "line-color": renk("--puck-kenar"), "line-width": 1.6, "line-dasharray": [3, 3] } });
  ekle({ id: "rota-serit", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota"), "line-width": 6, "line-opacity": 0.18 } });
  ekle({ id: "rota-nokta", type: "symbol", source: "rota", layout: { ...sembol, "icon-image": "yaya-nokta" } });
  for (const [ad, w, h] of [["bos-uc", 150, 112], ["bos-bas", 30, 30], ["bos-balon", 78, 42]]) if (!harita.hasImage(ad)) harita.addImage(ad, { width: w, height: h, data: new Uint8Array(w * h * 4) });
  yolNo(); harita.addSource("uc-bos", { type: "geojson", data: ucBosVeri(rota?.nokta) });
  harita.addLayer({ id: "uc-bos", type: "symbol", source: "uc-bos", layout: { "icon-image": ["get", "i"], "icon-allow-overlap": true, "icon-offset": ["match", ["get", "i"], "bos-uc", ["literal", [0, 4]], "bos-balon", ["literal", [0, -29]], ["literal", [0, 0]]] } });
  harita.addSource("dogruluk", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  ekle({ id: "dogruluk", type: "circle", source: "dogruluk", paint: { "circle-color": renk("--p-vurgu"), "circle-opacity": 0, "circle-stroke-color": renk("--p-vurgu"), "circle-stroke-width": 1, "circle-stroke-opacity": 0, "circle-opacity-transition": { duration: 300 }, "circle-stroke-opacity-transition": { duration: 300 }, "circle-pitch-alignment": "map", "circle-radius": 0 } });
  harita.addSource("ara-cember", { type: "geojson", data: { type: "FeatureCollection", features: [] } }); // kategori haritası: 'yakında yok' yarıçap çemberi
  ekle({ id: "ara-cember-dolgu", type: "fill", source: "ara-cember", paint: { "fill-color": renk("--p-vurgu"), "fill-opacity": 0.08 } });
  ekle({ id: "ara-cember-cizgi", type: "line", source: "ara-cember", paint: { "line-color": renk("--p-yazi"), "line-width": 2, "line-dasharray": [2, 2], "line-opacity": 0.6 } });
  yuruyusCizgisi(); trafikKur();
  izleme.rotaCizildi = true; izleme.rotaOge = rota ? 1 : 0; dogrulukCiz();
}
/** Otoyol numarası: yeşil levha (O-2). Hazır stilin levha resmi eksik olduğundan kendi çizimimiz. */
function yolNo() {
  if (!harita.getSource("openmaptiles")) return; const n = 48, cv = document.createElement("canvas"); cv.width = cv.height = n; const g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(0, 0, n, n, 11); g.fill(); g.fillStyle = "#0b7a45"; g.beginPath(); g.roundRect(3, 3, n - 6, n - 6, 8); g.fill();
  if (harita.hasImage("yol-no")) harita.removeImage("yol-no"); harita.addImage("yol-no", g.getImageData(0, 0, n, n), { pixelRatio: 2, stretchX: [[14, 34]], stretchY: [[14, 34]], content: [8, 5, 40, 43] });
  harita.addLayer({ id: "yol-no", type: "symbol", source: "openmaptiles", "source-layer": "transportation_name", minzoom: 9, filter: ["all", ["==", ["slice", ["to-string", ["get", "ref"]], 0, 2], "O-"], ["<=", ["length", ["to-string", ["get", "ref"]]], 4]], layout: { "symbol-placement": ["step", ["zoom"], "point", 11, "line"], "symbol-spacing": 320, "text-field": ["get", "ref"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-rotation-alignment": "viewport", "icon-rotation-alignment": "viewport", "icon-image": "yol-no", "icon-text-fit": "both", "icon-text-fit-padding": [1, 2, 1, 2], "text-padding": 6 }, paint: { "text-color": "#fff" } });
}
// Trafik katmanı (yalnız araç adresi varsa): Worker /trafik karosu (TomTom flow), yollar üstünde, rota çizgilerinin altında. Ayar kapalıyken kaynak/katman hiç eklenmez (istek yok).
function trafikKur() {
  if (!GERCEK || !ayar.trafik || harita.getSource("trafik")) return;
  harita.addSource("trafik", { type: "raster", tiles: [`${ARAC_URL}/trafik/{z}/{x}/{y}.png`], tileSize: 256, minzoom: 10, maxzoom: 18 }); // Worker z 10..18 kabul eder
  harita.addLayer({ id: "trafik", type: "raster", source: "trafik", paint: { "raster-opacity": 0.7 } }, harita.getLayer("alt-kenar") ? "alt-kenar" : undefined);
}
function trafikUygula() {
  if (!harita.getLayer("alt-kenar")) return; // stil yükleniyor: style.load katmanlar() içinde kurar
  if (ayar.trafik) trafikKur(); else { if (harita.getLayer("trafik")) harita.removeLayer("trafik"); if (harita.getSource("trafik")) harita.removeSource("trafik"); }
}
// Konum doğruluk halkası: coords.accuracy metre yarıçaplı daire; piksel yarıçapı zoom ile 2^z katlanır (üstel interpolasyon), enlem düzeltmeli.
const HALKA_MIN_M = 15;
let dogruluk = null; // { lat, lon, m }
function dogrulukCiz() {
  const s = harita?.getSource?.("dogruluk"); if (!s) return;
  s.setData(dogruluk ? nokta([dogruluk.lat, dogruluk.lon]) : { type: "FeatureCollection", features: [] });
  const r0 = dogruluk ? metrePiksel0(dogruluk.m, dogruluk.lat) : 0;
  const gorun = !!dogruluk && dogruluk.m > HALKA_MIN_M; // MOTION §4: ≤15 m'de halka kaybolur
  harita.setPaintProperty("dogruluk", "circle-opacity", gorun ? 0.12 : 0); harita.setPaintProperty("dogruluk", "circle-stroke-opacity", gorun ? 0.35 : 0);
  harita.setPaintProperty("dogruluk", "circle-radius", ["interpolate", ["exponential", 2], ["zoom"], 0, r0, 24, r0 * 2 ** 24]);
}
function dogrulukYaz(lat, lon, m) {
  if (!Number.isFinite(m) || m <= 0) { dogruluk = null; } else { dogruluk = { lat, lon, m }; }
  izleme.dogrulukM = dogruluk?.m ?? null; $("zayif").hidden = !(dogruluk && dogruluk.m > ZAYIF_KONUM_M);
  dogrulukCiz();
}
// Sahne (palet, 3B bina, ağaç, ışık) önce, rota katmanları üstüne; tema değişince stil yeniden yüklenir ve ikisi de yeniden eklenir.
let poiEngel = null, stilSayac = 0;
const haritaAc = () => $("harita").classList.remove("kuruluyor"); $("harita").classList.add("kuruluyor"); // ilk açılışta hazır stilin kendi yazı ve simgeleri bir an görünüp değişmesin
harita.on("style.load", async () => {
  setTimeout(haritaAc, 2500); // simgeler gecikse de harita bekletilmez
  const n = ++stilSayac; sahneUygula(harita, haritaStil === "koyu", ayar.bina3b); poiEngel = null;
  yolKur(harita, haritaStil === "koyu", harita.getStyle().layers.find((l) => l.type === "fill-extrusion")?.id);
  try { await poi.kur(harita, { taslak: "A", glif: await poi.glifOku(), surus: true }); } catch (e) { izleme.poiHata = String(e); } // POI düşse de rota çizilir
  haritaAc(); if (n !== stilSayac) return; // tema/stil bu arada yeniden yüklendi: yenisi kuracak
  katmanlar();
  try { poiEngel = poi.engelKur(harita, { rotaKaynak: "rota" }); if (puckSon) poiEngel.puck(puckSon); } catch (e) { izleme.poiHata = String(e); }
  if (!$("varis").hidden) rotaSoluk(true);
  if (mod === "surus") poi.surusKipi(harita, true);
  yolGor.gorunum();
});
harita.on("load", () => { izleme.haritaHazir = true; setTimeout(() => arama.hazirla(), 2500); sigdir(); parkCiz(); });
const yatay = matchMedia("(max-height:500px) and (orientation:landscape)");
yatay.addEventListener?.("change", () => { if (mod === "rotalar") requestAnimationFrame(() => sigdir()); });
function sigdir(sure = 0) {
  if (!rota) return;
  const b = new maplibregl.LngLatBounds(); (mod === "rotalar" && liste.length ? liste : [rota]).forEach((r) => r.nokta.forEach(([la, lo]) => b.extend([lo, la]))); // seçim ekranında alternatifler de kadrajda
  if (!sure) { harita.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); // takip kamerasının üst payı genel bakışa taşınmasın
    const H = harita.getContainer().clientHeight, ust = guvenliUst();
    const yan = yatay.matches && mod === "rotalar" ? $("sayfa").offsetWidth : 0; // yatayda rota paneli solda durur
    harita.fitBounds(b, { padding: { top: ust + 56, bottom: yan ? 24 : Math.min(sayfaBoyu() + 64 /* varış iğnesinin adı */, H - ust - 100), left: yan + 60, right: 60 }, bearing: 0, pitch: 0, duration: 0 }); return; }
  // Sürüşte genel bakış (MOTION §3). fitBounds haritanın o anki takip payını kadraj payına EKLER (iki kat pay: rota sığmaz); kadraj payı yokken hesaplanır, pay sıfırlanarak animasyon yapılır.
  const pb = $("surusCubuk").offsetHeight + 64 /* Odakla düğmesi rotanın ucunu örtmesin */, once = harita.getPadding(), sifir = { top: 0, bottom: 0, left: 0, right: 0 };
  harita.setPadding(sifir); const kam = harita.cameraForBounds(b, { padding: { top: $("levha").getBoundingClientRect().bottom + 24, bottom: pb + 24, left: 48, right: 48 }, bearing: 0, pitch: 0 }); harita.setPadding(once);
  if (kam) harita.easeTo({ ...kam, padding: sifir, bearing: 0, pitch: 0, duration: sureAz(sure), easing: INOUT });
}
/** Mod çizgi dili (DETAY): araç hale+kenar+dolgu · yürüyüş rehber şerit + halkalı nokta · bisiklet şeritli yol; alternatifler gri. */
function yuruyusCizgisi() {
  if (!harita.getLayer("rota")) return;
  const m = aktifMod, y = m === "pedestrian", b = m === "bicycle", g = (acik) => (acik ? "visible" : "none");
  const gorun = { "rota-hale": !y && !b, "rota-kenar": !y, "rota": !y, "rota-orta": b, "rota-serit": y, "rota-nokta": y, "rota-yogun": !y && !b, "alt-yogun": !y && !b, "alt-kenar": !y, "alt": !y, "alt-nokta": y };
  for (const [id, a] of Object.entries(gorun)) harita.setLayoutProperty(id, "visibility", g(a));
  harita.setPaintProperty("rota-kenar", "line-width", genis(b ? 12 : 16));
  harita.setPaintProperty("rota", "line-width", genis(b ? 8 : 10));
}
// Varışta kalan rota soluklaşır (0,25); yeni sürüşte ve Bitir'de geri gelir.
const rotaSoluk = (s) => ["rota", "rota-kenar", "rota-yogun"].forEach((id) => harita.getLayer(id) && harita.setPaintProperty(id, "line-opacity", s ? 0.25 : 1));
const altOpaklik = (o) => { harita.getLayer("alt") && [["alt-kenar", "line-opacity"], ["alt", "line-opacity"], ["alt-nokta", "icon-opacity"]].forEach(([id, p]) => harita.setPaintProperty(id, p, o)); };

// --- Rota seçimi: süre balonları (haritada), alt sayfa ---
let vapur = []; // feribotla geçilen yerin işareti
let balonlar = [], rotaMod = aktifMod; // rotaMod: ekrandaki rotanın hesaplandığı mod (mod sekmesiyle eşleşmeli)
const sureYazi = (s) => { const dk = Math.max(1, Math.round(s / 60)); return dk >= 60 ? `${Math.floor(dk / 60)} sa ${dk % 60} dk` : `${dk} dk`; };
const kmYazi = (m) => (m >= 100000 ? `${Math.round(m / 1000).toLocaleString("tr-TR")} km` : m >= 1000 ? `${(m / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(m)} m`);
const saatYazi = (ms) => new Date(ms).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
const MOD_SIMGE = { car: '<svg width="22" height="18" viewBox="0 0 24 20" class="ic"><path d="M3 12 5 6.5A2 2 0 0 1 6.9 5h10.2a2 2 0 0 1 1.9 1.5L21 12v4a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-11v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 12h18"/></svg>',
  pedestrian: '<svg width="20" height="20" viewBox="0 0 24 24" class="ic"><circle cx="13.5" cy="4" r="1.8"/><path d="M9 21l2.5-6.5 3 3V21M11.5 14.5 12.5 8l-4 2.5-1 3.5M12.5 8l2.5 3.5 3 1"/></svg>',
  bicycle: '<svg width="20" height="20" viewBox="0 0 24 24" class="ic"><circle cx="5.5" cy="16" r="3.6"/><circle cx="18.5" cy="16" r="3.6"/><path d="M5.5 16 9 9h7l2.5 7M9 9l3.5 7H5.5M12.5 16 16 9M14.5 6.5h2.5"/></svg>' }; // index.html mod düğmeleriyle aynı simgeler
const BALON_YER = [0.3, 0.7, 0.2]; // ana 0,5'ten, alternatifler kendi yerinden başlar
// Balonlar üst üste binmez: ana önce yerleşir, her balon yolunun ekranda görünen ve öbür yollarla ortak olmayan parçasına oturur; hiçbiri uymazsa alternatif gizlenir.
function balonlariYerlestir() {
  const yogun = (balonlar.find((o) => o.ana)?.r.trafik ?? []).filter((t) => t.duzey >= 1).flatMap((t) => { const r = rota, k = (r.kum ??= kumulatif(r.nokta, mesafe)), a = k[t.bas], z = k[Math.min(t.son, k.length - 1)]; return Array.from({ length: 9 }, (_, i) => { const [la, lo] = rotadaKes(r.nokta, a + ((z - a) * i) / 8).nokta; return harita.project([lo, la]); }); });
  const uclar = balonlar.length ? [balonlar[0].r.nokta[0], balonlar[0].r.nokta.at(-1)].map(([la, lo]) => harita.project([lo, la])) : [], adE = uc?.getElement().lastChild, adW = Math.max(24, (adE?.offsetWidth ?? 0) / 2 + 2), adH = adE?.offsetHeight ?? 0, dolu = uclar.flatMap((q, i) => (i ? [{ x1: q.x - 24, x2: q.x + 24, y1: q.y - 52, y2: q.y + 2 }, { x1: q.x - adW, x2: q.x + adW, y1: q.y, y2: q.y + 4 + adH }] : [{ x1: q.x - 16, x2: q.x + 16, y1: q.y - 16, y2: q.y + 16 }])); // başlangıç ve hedef işareti örtülmez
  vapur.forEach((m) => { const q = harita.project(m.getLngLat()); dolu.push({ x1: q.x - 15, x2: q.x + 15, y1: q.y - 15, y2: q.y + 15 }); });
  const kap = harita.getContainer(), sag = kap.clientWidth, alt = kap.clientHeight - (yatay.matches ? 0 : sayfaBoyu()), sol = yatay.matches ? $("sayfa").offsetWidth : 0, ust = guvenliUst();
  const px = new Map(balonlar.map((o) => [o, o.r.nokta.map(([la, lo]) => harita.project([lo, la]))]));
  const yakinMi = (q, l) => l.some((b, i) => { if (!i) return false; const a = l[i - 1], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a.x + dx * t - q.x, a.y + dy * t - q.y) < 12; });
  [...balonlar].sort((x, y) => (y.ana ? 1 : 0) - (x.ana ? 1 : 0)).forEach((o, i) => {
    o.sarmal.hidden = false; const w = o.b.offsetWidth + 6, h = o.b.offsetHeight + 4; // ok ucu + marj; gizliyken ölçü sıfır çıkar
    const boy = uzunluk(o.r.nokta), hedefF = o.ana ? 0.5 : BALON_YER[(i - 1) % 3], obur = balonlar.filter((x) => x !== o).map((x) => px.get(x));
    const adaylar = Array.from({ length: 93 }, (_, n) => 0.04 + n / 100).sort((a, b) => Math.abs(a - hedefF) - Math.abs(b - hedefF)).flatMap((f) => {
      const p = rotadaKes(o.r.nokta, boy * f).nokta, xy = harita.project([p[1], p[0]]);
      // üstte; sığmazsa çizginin sağında ya da solunda, ucu yola dönük
      return [[0, xy.x - w / 2, xy.y - 8 - h, 8], [1, xy.x + 10, xy.y - h / 2, 0], [-1, xy.x - 10 - w, xy.y - h / 2, 0]].map(([yan, x1, y1, uc]) => { const k = { x1, x2: x1 + w, y1, y2: y1 + h + uc }; return { p, k, xy, yan, ort: yogun.filter((q) => q.x > k.x1 && q.x < k.x2 && q.y > k.y1 && q.y < k.y2).length }; });
    }).filter(({ k }) => k.x1 > sol + 4 && k.x2 < sag - 4 && k.y1 > ust && k.y2 < alt - 4).map((a) => ({ ...a, ortak: obur.some((l) => yakinMi(a.xy, l)) ? 1 : 0 })).sort((x, y) => x.ortak - y.ortak || Math.abs(x.yan) - Math.abs(y.yan) || x.ort - y.ort); // yalnız kendi yolu olan ve trafik rengini en az örten yer önce
    for (const { p, k, yan } of adaylar) {
      if (dolu.some((d) => k.x1 < d.x2 && d.x1 < k.x2 && k.y1 < d.y2 && d.y1 < k.y2)) continue;
      dolu.push(k); o.b.classList.toggle("sag", yan > 0); o.b.classList.toggle("sol", yan < 0); o.m.setOffset(yan ? [yan * (w / 2 + 10), h / 2] : [0, -8]); o.m.setLngLat([p[1], p[0]]); o.sarmal.hidden = false; return;
    }
    o.sarmal.hidden = true; // sığmıyorsa konumun ya da öbür balonun üstüne binmez: süre listede yazılı
  });
  harita.getSource("uc-bos")?.setData(ucBosVeri(rota?.nokta));
}
function balonlariYenile() {
  balonlar.forEach((o) => o.m.remove()); balonlar = []; vapur.forEach((m) => m.remove()); vapur = [];
  if (mod !== "rotalar" || !liste.length) return;
  liste.forEach((r) => {
    const ana = r === rota;
    const sarmal = document.createElement("div"), b = document.createElement("button");
    b.className = `balon${ana ? " ana" : ""}`; b.role = "radio"; b.setAttribute("aria-checked", String(ana)); b.dataset.ad = r.ad;
    b.innerHTML = `<div class="s tab">${ana ? MOD_SIMGE[rotaMod] ?? MOD_SIMGE.car : ""}<span></span></div><div class="k tab"></div>`;
    b.querySelector("span").textContent = sureYazi(r.sureS); b.lastChild.textContent = kmYazi(r.mesafeM);
    b.setAttribute("aria-label", `${sureYazi(r.sureS)}, ${kmYazi(r.mesafeM)}${ana ? ", seçili rota" : ", rotayı seç"}`);
    b.onclick = () => rotaSec(r);
    sarmal.append(b); sarmal.style.zIndex = ana ? "2" : "1";
    const p = rotadaKes(r.nokta, uzunluk(r.nokta) * 0.5).nokta;
    balonlar.push({ r, ana, b, sarmal, m: new maplibregl.Marker({ element: sarmal, anchor: "bottom", offset: [0, -8] }).setLngLat([p[1], p[0]]).addTo(harita) });
  });
  vapur = [...new Map(liste.filter((r) => r.vapur).map((r) => [r.vapur.map((x) => x.toFixed(3)).join(), r.vapur])).values()].map(([la, lo]) => { const x = document.createElement("div"); x.className = "vapur"; x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#k-iskele"/></svg>'; return new maplibregl.Marker({ element: x }).setLngLat([lo, la]).addTo(harita); });
  balonlariYerlestir();
}
harita.on("moveend", () => { if (balonlar.length) balonlariYerlestir(); });
const MOD_AD = { car: "Araç", pedestrian: "Yürüyüş", bicycle: "Bisiklet" };
const IGNE = '<path d="M12 22s-7.500-6.200-7.500-12a7.500 7.500 0 0 1 15 0c0 5.800-7.500 12-7.500 12z"/>', DURAK_EKLE = IGNE + '<path d="M12 6.500v7M8.500 10h7" stroke-width="2.200"/>', DURAK_VAR = IGNE + '<circle cx="12" cy="10" r="2.600" fill="currentColor" stroke="none"/>';
const CIP = { hizli: '<span class="ce hizli">En hızlı</span>', kisa: '<span class="ce kisa">Daha kısa</span>',
  ucretli: `<span class="ce ucretli">${ikon('<path d="M9 3v17.500c6 0 9.500-3.500 9.500-8.500M4.500 11.500l9.500-4.500M4.500 16l9.500-4.500"/>', 14)}<span class="yz">Ücretli</span></span>`,
  feribot: `<span class="ce feribot">${ikon('<g fill="currentColor" stroke="none"><path d="M13 4.600h3.200v4.400H13z"/><path d="M5 9.400h13.400v4H5z"/><path d="M1.600 13.600h20.800l-2.600 4.600H4.200z"/></g><path stroke-width="1.900" d="M2.200 21.400c1.600 0 1.600-1.100 3.200-1.100s1.600 1.100 3.200 1.100 1.600-1.100 3.200-1.100 1.600 1.100 3.200 1.100 1.600-1.100 3.200-1.100 1.600 1.100 3.200 1.100"/>', 17)}<span class="yz">Feribot</span></span>` };
/** Alt sayfa: en çok 3 rota satırı (süre, varış, km, fark, çipler, yol). Tek rota = tek satır, sahte alternatif yok. Seçim: aria-checked (rotaPaneliYaz). */
let satirVeri = [];
/** "Yoğun: Uzun Sokak Adı +23 dk": yer sığmazsa ad kısalır, dakika hep görünür. */
const nedenYaz = (k, t) => { const [, a, b] = /^(.*?)( \+\d+ dk)?$/.exec(t); k.firstElementChild.textContent = a; k.lastElementChild.textContent = b ?? ""; };
function satirlariKur() {
  const k = $("rListe"); k.classList.remove("yuk"); k.removeAttribute("aria-busy");
  satirVeri = rotaSatirlari(liste);
  baslaD.hidden = true; $("rKutu").append(baslaD); // liste yeniden kurulurken düğme kaybolmasın
  k.replaceChildren(...satirVeri.map((s, i) => {
    const b = document.createElement("button"), varis = saatYazi(Date.now() + s.sureS * 1000), fark = farkMetni(s.farkDk);
    b.className = "satir"; b.role = "radio"; b.dataset.rota = i;
    const no = anaYol(liste[i]), sr = rotaSeridi(liste[i], kumulatif(liste[i].nokta, mesafe)), yuz = (x) => (x * 100).toFixed(1) + "%", tl = aktifMod === "car" ? yolMaliyeti(s.mesafeM, ayar.yakitL, ayar.yakitTL) : null; // maliyet yalnız araç modunda, iki ayar doluysa
    b.dataset.yol = no[0] === "O" ? "otoyol" : no ? "devlet" : "sehir";
    b.innerHTML = `<b class="sure tab"></b><span class="ust1"><span class="ad tek"></span>${no ? `<span class="no ${no[0] === "O" ? "o" : ""}">${no}</span>` : ""}<span class="km tab"></span></span><span class="yolserit" aria-hidden="true" style="width:${yuz(s.sureS / Math.max(...satirVeri.map((x) => x.sureS)))}">${sr.yogun.map(([x, y, z]) => `<i class="yog d${Math.min(3, z)}" style="left:${yuz(x)};width:${yuz(Math.max(0.03, y - x))}"></i>`).join("")}</span><span class="alt1"><span class="neden"><span class="tek"></span><span></span></span><span class="etiketler"></span><span class="vr tab"></span></span>`;
    const neden = aktifMod === "car" ? nedenMetni(sr.neden, s.yol.replace(/ üzerinden$/, "")) : "";
    b.querySelector("b").textContent = sureYazi(s.sureS).replace(/(\d+) sa (\d+) dk/, "$1\u00a0sa $2\u00a0dk"); b.querySelector(".ad").textContent = s.yol.replace(/ üzerinden$/, "") || no || (i ? "Diğer yol" : "Önerilen yol"); b.querySelector(".vr").textContent = `${varis} varış`; nedenYaz(b.querySelector(".neden"), neden);
    b.querySelector(".km").textContent = kmYazi(s.mesafeM) + (tl != null ? ` · ${tl} TL` : ""); b.title = s.yol;
    b.setAttribute("aria-label", [sureYazi(s.sureS), kmYazi(s.mesafeM), varis + " varış", fark, neden, ...s.cipler.map((c) => ({ hizli: "en hızlı", kisa: "daha kısa", ucretli: "ücretli yol", feribot: "feribot" })[c]), s.yol].filter(Boolean).join(", "));
    const kutu = document.createElement("div"); kutu.className = "rsat"; kutu.append(b);
    return kutu;
  }));
  liste.forEach(havaYaz); adSigdir();
}
/** Yol adı sığmıyorsa "Caddesi" → "Cd." gibi kısalır. */
const adSigdir = () => document.querySelectorAll("#rListe .ad").forEach((a) => { if (a.scrollWidth > a.clientWidth) a.textContent = kisalt(a.textContent); });
/** Satırda hava uyarısı ve bir geçiş etiketi (ücretli yol, yoksa feribot); hava varken etiket simge olarak kalır; en hızlı ve daha kısa şeridin boyundan okunur. */
const ETIKET_SIRA = ["ucretli", "feribot"], HAVA_SIMGE = '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 15a4.5 4.5 0 1 1 1.2-8.8A5.5 5.5 0 0 1 18.8 8 3.5 3.5 0 0 1 18 15M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5"/></svg>';
function havaYaz(r, i) {
  const k = document.querySelectorAll("#rListe .satir .etiketler")[i]; if (!k) return;
  k.innerHTML = CIP[ETIKET_SIRA.find((c) => satirVeri[i]?.cipler.includes(c))] ?? "";
  if (!r.hava) return;
  const ad = havaMetni(r.hava).split(" · ")[0], c = document.createElement("span");
  c.className = "ce hava"; c.title = havaMetni(r.hava); c.setAttribute("aria-label", c.title);
  c.innerHTML = HAVA_SIMGE; k.prepend(c);
  const n = k.closest(".satir").querySelector(".neden"); if (n.textContent === "Yol açık" || !n.textContent) nedenYaz(n, r.hava.yer ? `${ad}: ${r.hava.yer}` : ad); // yoğunluk varsa o öndedir, yağış simgede kalır
}
async function havaYukle(r) {
  if (r.hava !== undefined) return;
  // ?hava=<araç adresi>: yalnız test (sahte Open-Meteo); CSP başka adrese izin vermez
  r.hava = null; const u = await rotaHavasi(r, Date.now(), fetch, Date.now(), param.get("hava") || undefined);
  if (u) { r.hava = u; havaYaz(r, liste.indexOf(r)); }
}
$("rListe").onclick = (ev) => { const b = ev.target.closest(".satir"); if (b && liste[+b.dataset.rota]) rotaSec(liste[+b.dataset.rota]); };
const modSimge = () => { $("modD").innerHTML = MOD_SIMGE[aktifMod] ?? MOD_SIMGE.car; };
/** Hedef adı iki satıra sığmıyorsa virgülden sonraki semt düşer. */
const hedefAdYaz = (ad) => { const h = $("hedefAd"); h.textContent = ad; if (h.scrollHeight > h.clientHeight + 2) h.textContent = ad.split(",")[0]; };
function rotaPaneliYaz() {
  document.querySelectorAll("#mod button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mod === aktifMod)));
  araYaz(); baslaD.hidden = !rota; // rota yokken (hata/yükleniyor) Başla hiç görünmez
  modSimge();
  $("vsaat").hidden = !(GERCEK && aktifMod === "car" && rota && !araDurak); $("cikD").hidden = $("vsaat").hidden; if ($("vsaat").hidden) cikisYaz(""); else if ($("sayfa").classList.contains("acik")) planYukle(); // çıkış saati yalnız araçta (trafik tahmini)
  document.querySelectorAll("#rListe .satir").forEach((b) => {
    const secili = liste[+b.dataset.rota] === rota; b.setAttribute("aria-checked", String(secili)); b.classList.toggle("levha", secili);
    if (!secili) return;
    const kutu = b.parentElement, k = $("rListe"); // seçili satır görünür alana; yalnız liste kayar
    const ust = kutu.offsetTop, alt = ust + kutu.offsetHeight + (parseFloat(getComputedStyle(k).scrollPaddingBottom) || 0); // kısa ekranda listenin altı solar: satır solmanın üstünde kalır
    if (ust < k.scrollTop) k.scrollTop = ust; else if (alt > k.scrollTop + k.clientHeight) k.scrollTop = ust; // yan ekranda liste satır başına oturur, ara konum geri kayar
  });
}
const baslaD = $("basla");
function rotaSec(r) {
  rota = r; surus = null; varildi = false; sinirKum = null;
  rotaYaz(rota.nokta); altYaz(); altOpaklik(1); balonlariYenile(); rotaPaneliYaz();
  if (GERCEK) havaYukle(r); // örnek rotada hava sorulmaz
  vNo++; if (cikisSon?.liste === liste && $("vSaat").value) return cikisSonuc(); // aynı aramanın başka yolu: çıkış saati o yolun süresine göre yeniden yazılır, istek atılmaz
  $("vSaat").value = ""; saatBos(); cikisYaz("");
}
/** Ne zaman çıkmalıyım: kullanıcı saati seçince TEK /route isteği (departAt = varış − mevcut süre; dönen trafikli süreyle düzeltilir). */
let vNo = 0;
const cikisYaz = (t, c) => { $("vSonuc").textContent = t || "Varış saatini seç"; cikDYaz(c); }; // sonuç başlığın yerine, çıkış saati düğmeye yazar
function cikDYaz(c) {
  const b = $("cikD"), y = b.querySelector("span"); b.classList.toggle("dolu", c != null); $("rListe").classList.toggle("simdi", c != null); // satırlar şu anki yolculuğu gösterir: düğmede ileri saat varken bunu söyler
  y.innerHTML = c == null ? "Çıkış saati" : `${new Date(c).toDateString() === new Date().toDateString() ? "" : "Yarın "}${saatYazi(c)}<span class="ek"> çıkış</span>`;
  if (c == null) b.removeAttribute("aria-label"); else b.setAttribute("aria-label", `Çıkış saati: ${y.textContent}`);
}
$("cikD").onclick = () => { if (!$("sayfa").classList.contains("acik")) $("rotaPaneli").classList.add("cikis"); kademeGec(); }; // çıkış saati açıkken ulaşım düğmeleri, kısa ekranda rota listesi de yerini plana bırakır
/** Çıkış saati planı: sayfa açılınca şimdi ve önümüzdeki yarım saatlerde yol kaç dakika sürer, o saatte hava nasıl. Rota listesi başına bir kez sorulur (5 /route), yalnız bellekte. */
let plan = { liste: null, t: 0 };
async function planYukle() {
  if ($("vsaat").hidden || !rota || (plan.liste === liste && Date.now() - plan.t < 600000)) return;
  const bu = (plan = { liste, t: Date.now() }), bas = rota.nokta[0], bit = rota.nokta.at(-1), hizli = liste.reduce((a, r) => (r.sureS < a.sureS ? r : a)), hava = (t) => rotaHavasi(hizli, t, fetch, Date.now(), param.get("hava") || undefined);
  const l = [{ t: bu.t, sn: hizli.sureS }, ...cikisSaatleri(bu.t).map((t) => ({ t, sn: null }))]; planYaz(l, true);
  l[0].hava = await hava(bu.t);
  for (const x of l.slice(1)) {
    if (plan !== bu) return;
    try { const r = rotalariCoz(await aracGet("/route", { ...rotaSorgu(bas, { lat: bit[0], lon: bit[1] }), maxAlternatives: 0, departAt: departAtYaz(x.t) }))[0]; x.hava = await hava(x.t); x.sn = havaliSure(r.sureS, x.hava?.tur); x.ek = Math.round((x.sn - r.sureS) / 60); } catch { x.yok = true; }
    if (plan === bu) planYaz(l, true);
  }
  if (plan !== bu) return; planYaz(l, false); if (l.some((x) => x.yok)) plan.t = 0; // eksik kaldıysa sıradaki açılışta yeniden sorulur
}
function planYaz(l, suruyor) {
  const dolu = l.filter((x) => x.sn), en = enIyiCikis(dolu), iyi = suruyor ? null : dolu[en.i], cok = Math.max(...dolu.map((x) => x.sn));
  $("cBas").textContent = suruyor ? "Çıkış saatleri karşılaştırılıyor" : dolu.length < 2 ? "Çıkış saatleri alınamadı" : en.i ? `En iyisi ${saatYazi(iyi.t)}, ${en.dk} dk kazanırsın` : "Şimdi çıkabilirsin";
  $("cPlan").replaceChildren(...l.map((x, i) => {
    const s = document.createElement("li"), ad = x.hava ? HAVA_AD[x.hava.tur] + (x.ek ? ` +${x.ek} dk` : "") : x === iyi ? "En uygun" : ""; s.className = x === iyi ? "iyi" : "";
    s.innerHTML = `<span class="cs tab">${i ? saatYazi(x.t) : "Şimdi"}</span><span class="co"><i style="width:${x.sn ? Math.round((x.sn / cok) * 100) : 0}%"></i>${ad ? `<small>${ad}</small>` : ""}</span><b class="cd tab">${x.sn ? sureYazi(x.sn) : x.yok ? "–" : "…"}</b>`; return s;
  }));
}
const saatBos = () => $("vSaatK").classList.toggle("bos", !$("vSaat").value);
let cikisSon = null; // { liste, varis, sureS }: son hesap, sureS önerilen yolun o saatteki süresi
function cikisSonuc() {
  const c = cikisZamani(cikisSon.varis, cikisSon.sureS * (rota.sureS / (liste[0]?.sureS || rota.sureS)), Date.now()); // seçili alternatif önerilenden yavaşsa o oranda erken çık
  cikisYaz(c == null ? "Yetişemezsin" : `En geç ${saatYazi(c)} çık`, c);
}
async function cikisHesapla() {
  cikisSon = null;
  const v = $("vSaat").value; saatBos(); if (!v || !rota) { vNo++; return cikisYaz(""); }
  const yaz = cikisYaz;
  const [sa, dk] = v.split(":").map(Number), d = new Date(); if ($("vYarin").getAttribute("aria-pressed") === "true") d.setDate(d.getDate() + 1); d.setHours(sa, dk, 0, 0);
  const varis = d.getTime(), simdi = Date.now(), no = ++vNo;
  if (varis <= simdi) return yaz("Geçmiş saat, yarını seç");
  const bit = rota.nokta[rota.nokta.length - 1], kalkis = Math.max(simdi + 60000, varis - rota.sureS * 1000);
  yaz("Hesaplanıyor…");
  try {
    const l = rotalariCoz(await aracGet("/route", { ...rotaSorgu(rota.nokta[0], { lat: bit[0], lon: bit[1] }), maxAlternatives: 0, departAt: departAtYaz(kalkis) }));
    if (no !== vNo) return;
    cikisSon = { liste, varis, sureS: l[0].sureS }; cikisSonuc();
  } catch { if (no === vNo) yaz("Hesaplanamadı"); }
}
$("vSaat").onchange = cikisHesapla;
["vBugun", "vYarin"].forEach((k) => { $(k).onclick = () => { $("vBugun").setAttribute("aria-pressed", String(k === "vBugun")); $("vYarin").setAttribute("aria-pressed", String(k === "vYarin")); cikisHesapla(); }; });
function rotalariGoster(l, ad) {
  liste = l.slice(0, 3); rotaMod = aktifMod; mod = "rotalar"; sayfa = null;
  rDurum(""); satirlariKur(); rotaSec(liste[0]); ekranGoster(); hedefAdYaz(ad || hedef?.ad || "");
}
const durumKutu = $("durum"); let durumZ = null;
function durum(t, kalici) {
  clearTimeout(durumZ); durumKutu.textContent = t || ""; durumKutu.hidden = !t;
  if (t && !kalici) durumZ = setTimeout(() => { durumKutu.hidden = true; }, 6000);
}
$("geri").onclick = () => { istekNo++; rDurum(""); durum(""); modAyarla(ayar.mod); mod = "acilis"; rota = null; liste = []; hedef = null; araDurak = null; rotaYaz(null); altYaz(); balonlariYenile(); $("ara").value = ""; ekranGoster(); };
$("modD").onclick = () => yaySayfa.kademeyeGit(taban() + 1);
document.querySelectorAll("#mod button").forEach((b) => { b.onclick = () => { if (b.disabled || b.dataset.mod === aktifMod) return; aktifMod = b.dataset.mod; yuruyusCizgisi(); if (hedef) hedefSec(hedef, true); else rotaPaneliYaz(); }; });
if (!GERCEK) document.querySelectorAll("#mod button:not([data-mod=car])").forEach((b) => { b.disabled = true; b.title = "Örnek modda yalnız araç rotası var"; });

// --- Araç (Cloudflare Worker): arama + rota. Anahtar PWA'da YOK; yanıt/konum diske yazılmaz, yalnız oturum belleği ---
const aracGet = (yol, sorgu) => aracGetir((...a) => fetch(...a), ARAC_URL, yol, sorgu); // 12 sn zaman aşımı: surus.js
let hedef = null, yenidenBekliyor = false, yenidenNo = 0, sonYenidenMs = -1e9; // arama: araekran.js (oturum belleği orada)
let tazeKonum = null; // { k, t }: canlı izlemenin son iyi konumu
function konumAl() {
  const k = param.get("konum"); // test/geliştirme: ?konum=lat,lon
  if (k) return Promise.resolve(k.split(",").map(Number));
  if (tazeKonum && performance.now() - tazeKonum.t < 10000 && !document.hidden) return Promise.resolve(tazeKonum.k); // izleme sürerken yeniden sorulmaz: rota hemen hesaplanır
  return new Promise((ok, red) => {
    if (!("geolocation" in navigator)) return red(new Error("Bu cihazda konum yok."));
    const geldi = (p) => { yerYaz(p.coords.latitude, p.coords.longitude); dogrulukYaz(p.coords.latitude, p.coords.longitude, p.coords.accuracy); ok([p.coords.latitude, p.coords.longitude]); };
    const hata = (e) => red(Object.assign(new Error(e.code === 1 ? "Konum izni gerekli: başlangıç noktası bilinmiyor." : "Konum alınamadı."), { kod: e.code === 1 ? "izin" : "konum" }));
    if (tazeKonum) setTimeout((k) => ok(k), 1500, tazeKonum.k); // telefon hareketsizken sistem yeni konum üretmez: canlı izlemenin son konumu geçerlidir, 10 sn beklenmez
    // kapalı yerde GPS 10 sn'de gelmeyebilir: ağ konumuyla bir kez daha dene
    navigator.geolocation.getCurrentPosition(geldi, (e) => (e.code === 1 ? hata(e) : navigator.geolocation.getCurrentPosition(geldi, hata, { enableHighAccuracy: false, maximumAge: 60000, timeout: 8000 })), { enableHighAccuracy: true, timeout: 10000 });
  });
}
/** Ayarlardaki rota seçenekleri Worker parametrelerine: ücretli yol/feribot kaçınma yalnız araç modunda (yaya/bisiklette TomTom desteklemez). */
const rotaSorgu = (bas, h) => ({ loc: `${bas[0].toFixed(5)},${bas[1].toFixed(5)}:${h.lat.toFixed(5)},${h.lon.toFixed(5)}`, maxAlternatives: ayar.alt - 1, travelMode: aktifMod,
  ...(aktifMod === "car" && (ayar.ucretli || ayar.feribot) ? { avoid: [ayar.ucretli && "tollRoads", ayar.feribot && "ferries"].filter(Boolean) } : {}) });
const rotaIste = async (bas, h) => rotalariCoz(await aracGet("/route", rotaSorgu(bas, h)));
/** Ara durak (tek): iki ayrı yol istenir, tek rota gibi gösterilir. Sürüş önce durağa gider; varınca "Yola devam et" ile asıl hedefe. */
let araDurak = null, asilHedef = null;
async function araYol(bas, h) {
  const [ilk, son] = await Promise.all([rotaIste(bas, araDurak), aracGet("/route", { ...rotaSorgu([araDurak.lat, araDurak.lon], h), maxAlternatives: 0 }).then(rotalariCoz)]);
  return ilk.map((r) => yolBirlestir(r, son[0]));
}
const araYaz = () => { const b = $("araD"); b.hidden = !(GERCEK && aktifMod === "car" && hedef && mod === "rotalar"); b.classList.toggle("dolu", !!araDurak); b.innerHTML = `${ikon(araDurak ? DURAK_VAR : DURAK_EKLE)}<span>${araDurak ? e(adresKisa(araDurak.ad)) : "Durak ekle"}</span>`; b.setAttribute("aria-label", araDurak ? `Ara durak ${araDurak.ad}, kaldır` : "Ara durak ekle"); };
$("araD").onclick = () => { if (araDurak) { araDurak = null; return hedefSec(hedef, true); } arama.ac(null, false, (y) => { araDurak = y; hedefSec(hedef, true); }); };
/** İSPARK boş yerleri: araç kapalıysa ya da ağ yoksa boş liste (otopark araması yine çalışır). */
let isparkSon = { t: -1e9, l: [] }; // 2 dk bellekte; konum gönderilmez, yanıt yoksa otopark listesi doluluk bilgisi olmadan çalışır
const isparkAl = async () => { if (!GERCEK) return []; if (performance.now() - isparkSon.t > 120000) try { isparkSon = { t: performance.now(), l: await (await fetch(ISPARK_URL, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(6000) })).json() }; } catch { return []; } return isparkSon.l; };
let istekNo = 0;
/** Hata dili: ekranda başka modun rotası varsa o kalır ve sekme ona döner (yalnız not); hiç rota yoksa kalıcı durum + Tekrar dene. */
const rDurum = (baslik, tekrar, alt = "") => { $("rDurum").hidden = !baslik; $("rDurumB").textContent = baslik || ""; $("rDurumA").textContent = alt; $("rDurumA").hidden = !alt; $("rTekrar").hidden = !tekrar; if (tekrar) $("rTekrar").textContent = tekrar; };
function rotaHata(err) {
  durum(""); const k = $("rListe"); k.classList.remove("yuk"); k.removeAttribute("aria-busy");
  const yok = err.durum === 502 || err.durum === 404 || /bulunamadı/.test(err.message), denenen = aktifMod;
  // Sebep ayrı söylenir: konum izni kapalı / internet yok / yol yok; izin ve ağ metni "Rota alınamadı" ile ezilmez.
  const sebep = err.kod === "izin" ? ["Konumun kapalı", "Konumu aç", "Telefon ayarlarından konuma izin ver."]
    : err.kod === "konum" ? ["Konum alınamadı", "Tekrar dene", ""]
    : (navigator.onLine === false || err instanceof TypeError) ? ["İnternet yok", "Tekrar dene", ""] : null;
  if (denenen !== rotaMod && liste.length) { aktifMod = rotaMod; yuruyusCizgisi(); rotaPaneliYaz(); $("basla").disabled = false; rDurum(sebep ? sebep[0] : yok ? `${MOD_AD[denenen]} yolu yok` : "Rota alınamadı", false); return; }
  rota = null; liste = []; rotaYaz(null); altYaz(); balonlariYenile(); satirlariKur(); rotaPaneliYaz(); $("basla").disabled = true;
  if (sebep) return rDurum(sebep[0], sebep[1], sebep[2]);
  rDurum(yok && denenen !== "car" ? `${MOD_AD[denenen]} yolu yok` : /bulunamadı/.test(err.message) ? "Yol bulunamadı" : "Rota alınamadı", "Tekrar dene");
}
const KONUM_AC = globalThis.SapakAndroid ? "Telefonun Ayarlar › Uygulamalar › Sapak › İzinler › Konum ekranında izin ver." : /iPhone|iPad/.test(navigator.userAgent) ? "iPhone'da Ayarlar › Gizlilik ve Güvenlik › Konum Servisleri ekranını aç. Safari satırında “Uygulamayı Kullanırken” seçili olsun." : "Tarayıcı ayarlarından bu sayfaya konum izni ver.";
const izinKapali = () => !$("rDurum").hidden && $("rTekrar").textContent === "Konumu aç";
$("rTekrar").onclick = async () => {
  if (!hedef) return; const once = izinKapali(); await hedefSec(hedef, true);
  if (once && izinKapali() && await sor({ bas: "Konumu aç", alt: KONUM_AC, tamam: "Tekrar dene" })) $("rTekrar").click();
};
const AG_YOK = "İnternet yok. Harita bağlanınca gelir.";
const agYaz = () => { if (navigator.onLine === false && !izleme.haritaHazir) durum(AG_YOK, true); };
addEventListener("offline", agYaz); agYaz();
addEventListener("online", () => {
  if (durumKutu.textContent === AG_YOK) durum("");
  const st = harita.getStyle(); if (!st) harita.setStyle(STIL, { diff: false }); // stil hiç inmedi: MapLibre kendiliğinden yeniden denemez
  else for (const [ad, k] of Object.entries(st.sources)) if (k.type === "vector") harita.refreshTiles(ad); // inemeyen karolar
  if (hedef && !$("rDurum").hidden && $("rDurumB").textContent === "İnternet yok" && !$("rTekrar").hidden) hedefSec(hedef, true);
});
/** Rota için konum: izin sorusu yanıtsızsa söyler, 20 sn'de vazgeçer (getCurrentPosition zaman aşımı izin sorusunu saymaz; konumAl'ın kendi iki denemesi en çok 18 sn). */
function rotaKonumu(no) {
  let bitti = false, son;
  const sor = setTimeout(async () => { const p = await navigator.permissions?.query({ name: "geolocation" }).catch(() => null); if (!bitti && no === istekNo && p?.state === "prompt") durum("Konum izni bekleniyor…", true); }, 3000);
  return Promise.race([konumAl(), new Promise((_, red) => { son = setTimeout(() => red(Object.assign(new Error("Konum alınamadı."), { kod: "konum" })), 20000); })])
    .finally(() => { bitti = true; clearTimeout(sor); clearTimeout(son); });
}
async function hedefSec(h, modDegisti, durak = null) {
  if (!modDegisti) { araDurak = durak; asilHedef = null; }
  const no = ++istekNo; $("ara").value = h.ad; hedef = h; rDurum(""); durum("Yol aranıyor…", true); $("basla").disabled = true;
  $("rListe").classList.add("yuk"); $("rListe").setAttribute("aria-busy", "true"); // eski satırlar yeni mod etiketiyle karışmasın: soluk + dokunulmaz
  if (!modDegisti) { liste = []; satirlariKur(); $("rListe").classList.add("yuk"); mod = "rotalar"; sayfa = null; modSimge(); ekranGoster(); hedefAdYaz(h.ad); }
  try {
    const bas = await rotaKonumu(no); if (no !== istekNo) return; durum("Yol aranıyor…", true);
    const l = await (araDurak && aktifMod === "car" ? araYol(bas, h) : rotaIste(bas, h));
    if (no !== istekNo) return; // daha yeni istek var: eski yanıt ekrana yazılmaz (mod/rota uyuşmazlığı)
    rotalariGoster(l, h.ad); sigdir(); $("basla").disabled = false; durum("");
    if (!modDegisti && !h.park) { yerler.son = sonEkle(yerler.son, h, Date.now()); yaz(ls, "sapak.son", yerler.son); }
  } catch (err) { if (no === istekNo) rotaHata(err); }
}

// --- Tam ekran arama (araekran.js): konum yalnız izin zaten verilmişse sessizce alınır ---
const konumSessiz = () => (param.get("konum") ? konumAl() : (navigator.permissions?.query({ name: "geolocation" }) ?? Promise.reject()).then((p) => (p.state === "granted" ? konumAl() : null))).catch(() => null);
const arama = aramaKur({ $, harita, maplibregl, yerler, aracGet, konumAl, konumSessiz, ispark: isparkAl, gecmis: () => oku(ls, "sapak.gecmis", []), puck: puckYaz, yerSec: (y) => yerAc(y), yolTarifi: (y) => hedefSec(y), sakla: (k) => yaz(ls, `sapak.${k}`, yerler[k]), ekranYenile: () => { ekranGoster(); sayfaCiz(); } });

izleme.dizin = () => arama.dizin; // test: telefondaki yer sayısı

// --- Yer kartı: arama ve geçmişten seçilen yer önce kartta; "Rota" yolu ister ---
let yer = null, yerIsaret = null;
function yerAc(y) {
  yer = y; mod = "yer"; sayfa = null; $("ara").value = y.ad;
  const ad = y.ad.split(",")[0], m = puckSon ? mesafe([puckSon[1], puckSon[0]], [y.lat, y.lon]) : null;
  $("yerAd").textContent = ad; $("yerKm").textContent = m == null ? "" : kmYazi(m);
  const adres = y.adres || y.ad.split(",").slice(1).join(",").trim(); $("yerAlt").textContent = adres; $("yerAlt").hidden = !adres;
  yerYazDugme(); $("yerPark").hidden = true;
  if (!y.ad.startsWith("İSPARK ")) isparkAl().then((l) => { // hedefin yakınında boş yeri olan otopark
    const p = yer === y && mod === "yer" ? yakinOtopark(isparkCoz(l), y.lat, y.lon) : null; if (!p) return;
    $("yerPark").querySelector(".bas").textContent = p.ad; $("yerPark").querySelector(".alt").textContent = `${kmYazi(p.m)} uzakta · ${bosMetni(p)}`; $("yerPark").onclick = () => yerAc({ ad: p.ad, lat: p.lat, lon: p.lon }); $("yerPark").hidden = false; ekranGoster();
  });
  const el = document.createElement("div"); el.className = "park-isaret yer-isaret";
  el.innerHTML = `<span class="kat igne" data-aile="arac"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="12" cy="12" r="5"/></svg></span>`;
  { const l = document.createElement("span"); l.className = "levha sehir igne-ad"; l.textContent = ad; el.prepend(l); }
  yerIsaret?.remove(); yerIsaret = new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -4] }).setLngLat([y.lon, y.lat]).addTo(harita);
  ekranGoster();
  harita.easeTo({ center: [y.lon, y.lat], zoom: Math.max(harita.getZoom(), 15), pitch: 0, bearing: 0, padding: { top: guvenliUst(), bottom: sayfaBoyu(), left: 0, right: 0 }, duration: sureAz(500) });
}
const yerKayitli = () => yerler.kayit.some((k) => k.lat === yer.lat && k.lon === yer.lon);
const yerYazDugme = () => { const k = yerKayitli(); $("yerKaydet").setAttribute("aria-pressed", String(k)); $("yerKaydet").setAttribute("aria-label", k ? "Favoriyi düzenle" : "Favorilere ekle"); };
function yerBirak() { yerIsaret?.remove(); yerIsaret = null; harita.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); }
$("yerKapat").onclick = () => { mod = "acilis"; yer = null; $("ara").value = ""; ekranGoster(); };
$("yerRota").onclick = () => hedefSec(yer);
$("yerKaydet").onclick = () => favoriAc(yer);
// --- Favori yer penceresi: ad ver, simge seç; düzenlerken öne al ya da sil. ---
let fav = null; // { y, i, simge }
const favKaydet = (l) => { yerler.kayit = l; yaz(ls, "sapak.kayit", l); $("yerDuz").hidden = true; fav = null; if (mod === "yer" && yer) yerYazDugme(); ekranGoster(); sayfaCiz(); };
const favSil = (l) => { const once = yerler.kayit, y = once.find((k) => !l.includes(k)); favKaydet(l); geriAlGoster(`“${y.ad.split(",")[0]}” silindi`, () => favKaydet(once)); };
function favSimge() { $("yerDuzS").innerHTML = YER_SIMGE.map((s) => `<button type="button" role="radio" data-simge="${s}" aria-checked="${s === fav.simge}" aria-label="${{ yildiz: "Yıldız", kalp: "Kalp", konut: "Bina", okul: "Okul", spor: "Spor", hastane: "Sağlık", market: "Market", kafe: "Kafe", yemek: "Yemek", park: "Park", ibadet: "Cami", durak: "Durak" }[s]}">${yerKaro({ simge: s })}</button>`).join(""); }
function favoriAc(y) {
  const i = yerler.kayit.findIndex((k) => k.lat === y.lat && k.lon === y.lon), k = yerler.kayit[i]; if (i < 0 && yerler.kayit.length >= 20) return durum("En çok 20 favori olur. Önce birini sil.");
  fav = { y, i, simge: k ? k.simge ?? "yildiz" : simgeOner(y.ad) ?? "yildiz", elle: !!k }; $("yerDuzBas").textContent = k ? "Favoriyi düzenle" : "Favorilere ekle"; $("yerDuzAlt").textContent = adresKisa(k?.adr || y.ad); $("yerDuzAd").value = k ? k.ad : y.ad.split(",")[0].slice(0, 40);
  $("yerDuzOne").hidden = i < 1; $("yerDuzSil").hidden = i < 0; favSimge(); $("yerDuz").hidden = false; $("yerDuz").firstElementChild.focus({ preventScroll: true });
}
$("yerDuzAd").onfocus = () => $("yerDuzAd").select(); $("yerDuzAd").oninput = () => { if (fav && !fav.elle) { fav.simge = simgeOner($("yerDuzAd").value) ?? simgeOner(fav.y.ad) ?? "yildiz"; favSimge(); } }; // ad yazılırken simge kendiliğinden uyar; elle seçilince durur
$("yerDuzS").onclick = (ev) => { const b = ev.target.closest("[data-simge]"); if (b) { fav.simge = b.dataset.simge; fav.elle = true; favSimge(); $("yerDuzS").querySelector("[aria-checked=true]").focus({ preventScroll: true }); } };
$("yerDuz").firstElementChild.onsubmit = (ev) => { ev.preventDefault(); const k = yerler.kayit[fav.i]; favKaydet(favoriYaz(yerler.kayit, { ad: $("yerDuzAd").value.trim() || fav.y.ad.split(",")[0], adr: k ? k.adr || k.ad : fav.y.ad, lat: fav.y.lat, lon: fav.y.lon, t: k?.t ?? Date.now(), simge: fav.simge }, fav.i)); };
$("yerDuzOne").onclick = () => favKaydet(oneAl(yerler.kayit, fav.i)); $("yerDuzSil").onclick = () => favSil(yerler.kayit.filter((_, j) => j !== fav.i));
$("yerDuzKapat").onclick = () => { $("yerDuz").hidden = true; fav = null; }; $("yerDuz").onclick = (ev) => { if (ev.target === $("yerDuz")) $("yerDuzKapat").click(); }; $("yerDuz").onkeydown = (ev) => { if (ev.key === "Escape") $("yerDuzKapat").click(); };
const favoriEkle = () => arama.ac(null, false, favoriAc, "Eklenecek yeri ara");
const yerAta = (k) => { yerler[k] = { ad: yer.ad, lat: yer.lat, lon: yer.lon }; yaz(ls, `sapak.${k}`, yerler[k]); durum(k === "ev" ? "Ev olarak kaydedildi" : "İş olarak kaydedildi"); };
$("yerEv").onclick = () => yerAta("ev"); $("yerIs").onclick = () => yerAta("is");
$("yerPaylas").hidden = !navigator.share;
$("yerPaylas").onclick = () => navigator.share({ title: yer.ad, text: yer.ad, url: `https://www.openstreetmap.org/?mlat=${yer.lat}&mlon=${yer.lon}#map=17/${yer.lat}/${yer.lon}` }).catch(() => {});

izleme.cember = () => arama.cember();
izleme.boya = (id, ozellik) => harita.getPaintProperty(id, ozellik); // duman: tema boyası okuma

// --- Ses ---
const ses = new Ses(ayrintiDuzeyi(ayar)); ses.duzey = ayar.duzey / 100; ses.acik = ayar.ses !== "kapali";
/** Kayıtlı ses açılışta kendiliğinden bir kez iner, sonra çevrimdışı çalışır; inene kadar telefonun sesi okur. */
async function sesYukle() {
  const ciz = () => { if (sayfa === "ayarlar") sayfaCiz(); }; let son = 0;
  bilgi.ses = { durum: "iniyor", yuzde: 0 };
  try { await ses.banka.yukle(ayar.sesKisi, (y) => { bilgi.ses.yuzde = Math.round(y * 100); if (bilgi.ses.yuzde >= son + 5) { son = bilgi.ses.yuzde; ciz(); } }); bilgi.ses = { durum: "hazir", atif: ses.banka.dizin?.atif }; }
  catch { bilgi.ses = { durum: ses.banka.hazir ? "hazir" : "hata", atif: ses.banka.dizin?.atif }; }
  ciz();
}
sesYukle();
const sesTusYaz = () => $("sesTus").setAttribute("aria-pressed", String(ayar.ses !== "kapali"));
sesTusYaz();
$("sesTus").onclick = () => { ayar.ses = ayar.ses === "kapali" ? "ac" : "kapali"; ayarUygula("ses"); };

/** Bilinen sabit kameralar (kamera.json, OpenStreetMap): yalnız araçta, sessiz levha. Eksik olabilir: levha yoksa "kamera yok" denmez. */
let kameraVeri = [], kameraYolda = []; fetch("kamera.json").then((r) => r.json()).then((l) => { kameraVeri = l; }).catch(() => {});
function kameraYaz(m) { const k = ayar.kamera ? siradakiKamera(kameraYolda, m) : null; $("kamera").hidden = !k; if (k) $("kamera").lastElementChild.textContent = kmYazi(Math.max(10, Math.round(k.uzakM / 10) * 10)); }
// --- Sürüş: core SurusIzleyici (Android Ekranlar.kt akışının aynası) ---
function surusKur() {
  tazeOran = 1;
  const sonra = rota.manevralar.slice(1);
  surus = new core.harita.core.PwaSurus(new Float64Array(rota.nokta.flat()), new Int32Array(sonra.map((x) => x.mesafeM)), sonra.map((x) => x.tur));
  ses.yeniRota(); sinirKum = null; varisIz.sifirla(); // yeni rota: tekrar süzgeci ve hız sınırı mesafe dizisi eskiyi taşımaz; okunan cümle kesilmez
  anonBas = izleme.anonslar.length; varildi = false; varisSoylendi = false; hizRef = null; hizSon = NaN; if (izleme.ani) { gecenM += izleme.ani.ilerlemeM; izleme.ani.ilerlemeM = 0; } toplamM = uzunluk(rota.nokta);
  kameraYolda = aktifMod === "car" ? rotadaKameralar(rota.nokta, kumulatif(rota.nokta, mesafe), kameraVeri) : [];
  akis.rota(rota.nokta); akis.ornek(0, sonHiz * hizKat, performance.now()); if (aktifMod === "car") yolGor.basla(rota, yogunMetre(rota, mesafe));
}
/** Sürüş başı özet: süre ve trafik gecikmesi (varış saati ekranda). Ayrıntı "Yalnız uyarılar" ise core susturur. */
function baslangicOzeti() {
  const t = ses.ozet(rota.sureS, rota.gecikmeS, performance.now());
  if (t) izleme.anonslar.push(t);
}
/** Rotadan çıkış (yalnız gerçek mod): anons + aynı hedefe yeni rota; 15 sn'de en çok bir deneme. */
/** Sürüşte daha hızlı yol: 8 dakikada bir taze rota sorulur, belirgin kazanç varsa öneri levhası çıkar. Kendiliğinden yol değişmez; 25 sn'de kapanır. */
let tazeOran = 1, hizliMs = 0, hizliZ = null, hizliRota = null, hizliSonM = 0;
const hizliGizle = () => { clearTimeout(hizliZ); hizliRota = null; $("hizliOneri").hidden = true; if (surus) payOlc(); };
$("hizliKal").onclick = hizliGizle;
$("hizliGec").onclick = () => { const r = hizliRota; hizliGizle(); if (!r || !surus || varildi) return; yenidenNo++; yenidenBekliyor = false; rota = r; rotaYaz(rota.nokta); surusKur(); };
async function hizliBak(a, lat, lon, tMs) {
  if (!GERCEK || !hedef || aktifMod !== "car" || a.sapti || yenidenBekliyor || hizliRota || tMs - hizliMs < HIZLI.araMs || !(a.kalanRotaM >= HIZLI.enAzKalanM) || !(a.manevraKalanM >= HIZLI.donuseM)) return;
  const basM = a.ilerlemeM;
  hizliMs = tMs; const bu = rota, tahminS = kalanSure(rota, a.ilerlemeM, toplamM) * tazeOran, kalan = rota.nokta.slice(noktaIndeksi(kumulatif(rota.nokta, mesafe), a.ilerlemeM));
  try {
    const taze = rotalariCoz(await aracGet("/route", { ...rotaSorgu([lat, lon], hedef), maxAlternatives: 2 })), ayni = ayniYol(taze, kalan), o = hizliYol(taze, kalan);
    if (ayni && rota === bu && surus && !varildi && !yenidenBekliyor && tahminS > 0) { tazeOran *= ayni.sureS / tahminS; yogunR = { rota, r: ayni, basM }; yolGor.trafik(yogunMetre(ayni, mesafe, basM), izleme.ani?.ilerlemeM ?? basM); } // yoldayken trafik değişti: varış saati ve yoldaki renkler tazelenir
    if (!o || rota !== bu || !surus || varildi || yenidenBekliyor) return;
    hizliSonM = basM + o.ayrimM - HIZLI.payM; if (!((izleme.ani?.ilerlemeM ?? 0) < hizliSonM)) return; // ayrım noktası geçildi ya da çok yakın: öneri geç kaldı
    hizliRota = o.rota; const no = anaYol(o.rota); $("hizliOneri").dataset.yol = no[0] === "O" ? "otoyol" : no ? "devlet" : "sehir";
    $("hizliDk").textContent = `${o.dk} dk daha hızlı`; $("hizliYol").textContent = no || rotaSatirlari([o.rota])[0].yol.replace(/ üzerinden$/, "") || "Başka yol"; $("hizliOneri").hidden = false; payOlc(); hizliZ = setTimeout(hizliGizle, 25000);
  } catch { /* ağ yok ya da kota: sıradaki turda yine sorulur */ }
}
async function yenidenRota(lat, lon, tMs) {
  hizliGizle();
  const no = ++yenidenNo, eski = () => !surus || varildi || no !== yenidenNo; // Bitir, varış ya da yeni Başla: geç gelen yanıt yeni sürüşün rotasını ezmez
  yenidenBekliyor = true; sonYenidenMs = tMs;
  const t = ses.yenidenRota(tMs); if (t) izleme.anonslar.push(t);
  try {
    const yeni = (await rotaIste([lat, lon], hedef))[0];
    if (eski()) return;
    rota = yeni;
    rotaYaz(rota.nokta); surusKur(); durum(""); izleme.yenidenSayisi = (izleme.yenidenSayisi ?? 0) + 1;
  } catch (err) { if (!eski()) durum(err.message); } finally { if (no === yenidenNo) yenidenBekliyor = false; }
}
// --- Sürüş kamerası: araç ekranda sabit durur, yol her karede altından akar (akis.js). Geçişler (Başla, Odakla, yön) o anki kameradan hareket eden hedefe kayar. ---
const INOUT = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const sureAz = (ms) => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms);
const KAMERA = { car: { zoom: 19, pitch: 65, sure: 1200 }, bicycle: { zoom: 17.5, pitch: 45, sure: 1000 }, pedestrian: { zoom: 18, pitch: 35, sure: 900 } }, KUZEY = { zoom: 17.5, pitch: 0 };
const GOLGE_MIN_HIZ = 1.5; // m/s: altında GPS yönü güvenilmez, son yön korunur
const akis = new Akis(), yolGor = new YolGorunum(harita, akis);
let sonKonum = null, takipZ = null, gpsYon = NaN, sonHiz = 0, hizKat = 1, kalanM = NaN, sapakM = NaN; // hizKat: hızlandırılmış örnek izde gerçek saniyedeki yol
let kamera = null, gecis = null, parmak = false, kareNo = 0, pay = null, kuzey = false;
/** Araç ekran boyunun %70'inde, alt çubuğun en az 56 px üstünde (kuzey yukarıda ortada): önündeki yol uzun görünür. */
function takipPadding() {
  const r = $("surusCubuk").getBoundingClientRect(), o = $("hizliOneri").getBoundingClientRect(), ust = o.height && o.left < innerWidth / 3 ? Math.min(r.top, o.top) : r.top; // dikey ekranda öneri levhası arabayı örtmez
  const alt = r.height ? Math.min(innerHeight * 0.4, Math.max(0, innerHeight - ust)) : 200, y = kuzey ? (innerHeight - alt) / 2 : Math.min(innerHeight * 0.7, innerHeight - alt - 56);
  return { top: Math.max(0, Math.round(2 * y - innerHeight + alt)), bottom: Math.round(alt), left: 0, right: 0 };
}
function payOlc() { const p = takipPadding(); if (!pay || p.top !== pay.top || p.bottom !== pay.bottom) pay = p; }
addEventListener("resize", () => { if (surus) payOlc(); });
function gecisBaslat(sure) { harita.stop(); const c = harita.getCenter(); gecis = { t: performance.now(), sure: sureAz(sure), c: [c.lat, c.lng], z: harita.getZoom(), p: harita.getPitch(), b: harita.getBearing(), y: harita.getPadding() }; kamera = null; }
/** Kare başına kamera. Eğim dönüşe yaklaştıkça dikleşir; duran araçta harita yeniden çizilmez. */
function kameraKur(k, t) {
  const g = kuzey ? KUZEY : KAMERA[aktifMod] ?? KAMERA.pedestrian, hedef = !kuzey && aktifMod === "car" ? egim(kalanM) : g.pitch, dt = kamera ? Math.min(0.25, (t - kamera.t) / 1000) : 0;
  let p = kamera ? kamera.p + (hedef - kamera.p) * (1 - Math.exp(-dt / 0.6)) : hedef;
  const sH = !kuzey && aktifMod === "car" && akis.duz ? bakisSapmasi(akis.iz ?? akis.duz, k.m, sapakM, k.yer, k.yon, p, 78271.517 * Math.cos(k.yer[0] * Math.PI / 180) / 2 ** g.zoom, innerWidth, innerHeight) : 0, s = kamera ? kamera.s + (sH - kamera.s) * (1 - Math.exp(-dt / 0.8)) : 0;
  const durgun = kamera && !k.degisti && !gecis && Math.abs(p - kamera.p) < 0.01 && Math.abs(s - kamera.s) < 0.02 && kamera.pay === pay; kamera = { t, p, s, pay }; if (durgun) return;
  let c = k.yer, z = g.zoom, b = kuzey ? 0 : k.yon + s, y = pay;
  if (gecis) {
    const G = gecis, f = G.sure ? Math.min(1, (t - G.t) / G.sure) : 1, e = INOUT(f), kat = 2 ** (z - G.z), ec = e * (z > G.z ? Math.min(2, kat) : Math.max(0.5, kat)) ** (1 - e), ara = (x, q, n = e) => x + (q - x) * n; // yakınlaşırken yer, ölçekle birlikte kayar
    c = [ara(G.c[0], c[0], ec), ara(G.c[1], c[1], ec)]; z = ara(G.z, z); p = ara(G.p, p); b = G.b + aciFark(G.b, b) * e; y = { top: ara(G.y.top ?? 0, y.top), bottom: ara(G.y.bottom ?? 0, y.bottom), left: 0, right: 0 }; if (f >= 1) gecis = null;
  }
  harita.jumpTo({ center: [c[1], c[0]], zoom: z, pitch: p, bearing: b, padding: y });
}
function kare() {
  kareNo = 0; if (!surus || varildi) return; kareNo = requestAnimationFrame(kare);
  const t = performance.now(), k = akis.kare(t); if (!k) return;
  if (k.degisti) { puckYaz(k.yer, k.yon); izleme.hedefYon = k.yon; }
  if (izleme.takip && !parmak) kameraKur(k, t);
}
// Parmak haritadayken kamera durur (her kare kamera yazılırsa kaydırma hiç başlayamaz); sürükleme olmadan kalkarsa takip sürer.
harita.on("touchstart", () => { parmak = true; }); harita.on("mousedown", () => { parmak = true; });
const parmakKalk = (e) => { if (e.touches?.length) return; if (parmak && surus && izleme.takip) gecisBaslat(300); parmak = false; };
for (const o of ["touchend", "touchcancel", "mouseup"]) addEventListener(o, parmakKalk, { passive: true });
// Konum işareti: yön yokken disk, araçta 3B modelin kareleri (arac.js), bisiklette ok, yürüyüşte koni. HTML marker: araba dışında dik durur (viewport), yön harita döndükçe doğru kalır (rotation map'e göre).
const PUCK_SVG = {
  disk: '<svg width="34" height="34" viewBox="-17 -17 34 34"><circle r="12" fill="var(--konum)" stroke="#fff" stroke-width="3.5"/></svg>',
  ok: `<svg width="68" height="68" viewBox="-40 -40 80 80"><circle r="27" fill="var(--p-vurgu)" stroke="var(--puck-kenar)" stroke-width="3"/><path d="M0 -14 L12 12 L0 6 L-12 12Z" fill="var(--p-vurgu-uzeri)" stroke="var(--p-vurgu-uzeri)" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  yaya: '<svg width="120" height="120" viewBox="-60 -60 120 120"><defs><radialGradient id="pk-koni" cx="0" cy="0" r="56" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color:var(--p-vurgu);stop-opacity:.55"/><stop offset=".7" style="stop-color:var(--p-vurgu);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--p-vurgu);stop-opacity:.06"/></radialGradient></defs><path d="M0 0 L-28 -48.5 A56 56 0 0 1 28 -48.5Z" fill="url(#pk-koni)" stroke="var(--p-vurgu)" stroke-opacity=".55" stroke-width="1.5" stroke-linejoin="round"/><circle r="11" fill="var(--p-vurgu)" stroke="var(--puck-kenar)" stroke-width="3.5"/></svg>',
};
const aracIs = new AracIsaret(); let puck = null, puckTip = null, puckRot = 0, puckSon = null;
function puckYaz(k, rot = 0) {
  const tip = mod === "surus" && surus ? ({ pedestrian: "yaya", bicycle: "ok" }[aktifMod] ?? "arac") : "disk";
  if (!puck) { const el = document.createElement("div"); el.className = "puck"; puck = new maplibregl.Marker({ element: el, rotationAlignment: "map", pitchAlignment: "viewport" }).setLngLat([k[1], k[0]]).addTo(harita); }
  if (puckTip !== tip) { if (tip === "arac") { puck.getElement().replaceChildren(aracIs.el); aracIs.ac(ayar.arac, ayar.aracRenk); } else puck.getElement().innerHTML = PUCK_SVG[tip]; puck.setRotationAlignment(tip === "arac" ? "viewport" : "map"); puckTip = tip; }
  puckRot = tip === "disk" ? 0 : rot; puck.setLngLat([k[1], k[0]]).setRotation(tip === "arac" ? 0 : puckRot); aracCiz(); puckSon = [k[1], k[0]]; if (mod !== "surus") poiEngel?.puck(puckSon); // görünmez engel: POI puck kutusuna girmez
  izleme.puckKonum = k;
}
/** Araç karesi haritanın o anki eğimine, dönüşüne ve yakınlığına göre; harita hareket ettikçe yenilenir. */
function aracCiz() { if (puckTip === "arac") aracIs.ciz(harita.getPitch(), puckRot - harita.getBearing(), harita.getZoom(), document.documentElement.dataset.tema === "koyu"); }
harita.on("move", aracCiz);
izleme.puck = () => ({ tip: puckTip, rot: puckRot });
// Kullanıcı haritayı kaydırır/yakınlaştırır/döndürürse takip kapanır, "Odakla" çıkar; programatik kamera (originalEvent yok) sayılmaz.
// Ayarlardaki "Takibe otomatik dönüş" süresi dolunca takip kendiliğinden açılır (0 = kapalı).
const pusYaz = () => { $("pus").hidden = !(surus && !varildi && aktifMod === "car" && izleme.takip && !kuzey); };
function takipDegistir(acik) {
  izleme.takip = acik; $("odakla").hidden = acik || !surus || varildi; pusYaz();
  clearTimeout(takipZ);
  if (acik) kamera = null;
  if (!acik && ayar.takipS > 0 && !varildi) takipZ = setTimeout(() => { if (surus && !izleme.takip) { odakla(); } }, ayar.takipS * 1000);
}
["dragstart", "zoomstart", "rotatestart", "pitchstart"].forEach((o) => harita.on(o, (ev) => { if (surus && kullaniciJesti(ev)) takipDegistir(false); }));
function odakla() { takipDegistir(true); gecisBaslat(800); }
$("odakla").onclick = odakla;
$("varisPaylas").hidden = !navigator.share;
$("varisPaylas").onclick = () => { const ad = hedef?.ad?.split(",")[0]; navigator.share({ text: `${ad ? ad + ": " : ""}saat ${$("kVaris").textContent} gibi varıyorum (${$("kKm").textContent} kaldı).` }).catch(() => {}); };
$("genel").onclick = () => { takipDegistir(false); sigdir(800); };
const SERIT_OK = { duz: '<path d="M8 18V4M3.5 8.5 8 4l4.5 4.5"/>', sag: '<path d="M5 18v-7a4 4 0 0 1 4-4h4M10 4l3 3-3 3"/>', sol: '<path d="M11 18v-7a4 4 0 0 0-4-4H3M6 4 3 7l3 3"/>' };
const seritYonu = (y) => (/LEFT/.test(y) ? "sol" : /RIGHT/.test(y) ? "sag" : "duz");
function seritYaz(man) {
  const s = (man?.seritler ?? []).slice(0, 6);
  $("serit").hidden = s.length < 2 || !!yolGor.son; // şeritler yolun kendisinde görünür; yalnız yol verisi yoksa
  $("serit").replaceChildren(...s.map((x) => { const sp = document.createElement("span"); if (x.izlenen) sp.className = "on";
    sp.innerHTML = `<svg class="ic" width="16" height="20" viewBox="0 0 16 20">${SERIT_OK[seritYonu(x.izlenen || x.yonler?.[0] || "")]}</svg>`; return sp; }));
}
const SONRA_M = 300; // hemen ardından gelen dönüş bu kadar yakınsa levhanın altında "Sonra" çıkar
function goster(a, gercek = null) {
  izleme.ani = { ilerlemeM: a.ilerlemeM, manevraIdx: a.manevraIdx, manevraKalanM: a.manevraKalanM, vardi: a.vardi, sapti: a.sapti };
  const m = rota.manevralar;
  const idx = a.manevraIdx < 0 ? Math.max(0, m.length - 2) : a.manevraIdx;
  const man = m[1 + idx];
  const kalan = Number.isFinite(a.manevraKalanM) ? Math.trunc(a.manevraKalanM) : man?.mesafeM ?? 0;
  if (man) {
    const [sayi, birim] = kmYazi(kalan < 995 ? Math.round(kalan / 10) * 10 : kalan).split(" "), sonraki = m[2 + idx], ek = !!sonraki && kalan <= 1000 && sonraki.mesafeM - man.mesafeM <= SONRA_M; $("manevra").hidden = false;
    $("levha").dataset.yol = yolGor.levha(a.ilerlemeM) ?? (man.otoyol ? "otoyol" : "sehir"); $("levha").dataset.hal = kalan > 1000 ? "uzak" : "yakin"; $("manevraOk").innerHTML = levhaOku(man);
    $("manevraMesafe").innerHTML = `<b>${sayi}</b> <small>${birim}</small>`; adYaz($("manevraMetin"), manevraMetni(man)); $("sonra").hidden = !ek; if (ek) $("sonra").lastElementChild.innerHTML = levhaOku(sonraki); seritYaz(man);
  }
  if (!sinirKum) sinirKum = kumulatif(rota.nokta, mesafe);
  kameraYaz(a.sapti ? NaN : a.ilerlemeM);
  rozetYaz(gecerliSinir(rota.sinirlar, noktaIndeksi(sinirKum, a.ilerlemeM)), izleme.hizKmh ?? NaN);
  const k = rotadaKes(rota.nokta, a.ilerlemeM); // geçilmiş rota kırpılır (Android G-logo-sapak)
  if (!yolGor.son || !izleme.takip) rotaYaz(k.kalan, a.ilerlemeM); // yol yüzeyi varken çizgi yalnız uzaktan bakışta görünür
  sonKonum = isaretKonumu(a.sapti, k.nokta, gercek); kalanM = a.manevraKalanM; sapakM = a.sapti ? NaN : a.ilerlemeM + kalanM; binaSaydam(harita, kalanM < 300); const simdiT = performance.now();
  if (a.sapti && gercek) akis.disari(gercek, sonHiz >= GOLGE_MIN_HIZ ? gpsYon : NaN, sonHiz * hizKat, simdiT); else akis.ornek(a.ilerlemeM, sonHiz * hizKat, simdiT); // sapmışken işaret ve kamera gerçek konumda
  yolGor.iste(a.ilerlemeM); payOlc(); if (!kareNo) kare();
  const kalanS = kalanSure(rota, a.ilerlemeM, toplamM) * tazeOran;
  $("kSure").textContent = sureYazi(kalanS); $("kKm").textContent = kmYazi(a.kalanRotaM); $("kVaris").textContent = saatYazi(Date.now() + kalanS * 1000);
  // Android Auto: kısa özet; "Bitir" oradan #surusBitir'e gelir
  globalThis.SapakAndroid?.surus(JSON.stringify({ tur: man?.tur ?? "duz", mesafeM: kalan, sokak: man ? manevraMetni(man) : "", sonrakiTur: m[2 + idx]?.tur ?? "", seritler: (man?.seritler ?? []).slice(0, 6).map((x) => ({ yon: seritYonu(x.izlenen || x.yonler?.[0] || ""), on: !!x.izlenen })), kalanM: Math.round(a.kalanRotaM), kalanS: Math.round(kalanS), hedefAd: hedef?.ad ?? "" }));
  durum(a.sapti ? (GERCEK ? "Yeni yol aranıyor…" : "Rotadan çıktınız. Canlı rota yok (örnek veri).") : a.zayif ? "Konum zayıf" : asilHedef && Date.now() - surusT0 < 6000 ? `Önce ${adresKisa(hedef.ad)}, sonra ${adresKisa(asilHedef.ad)}` : "", !!a.sapti); // duraklı sürüşün başı: süre ve varış durağa kadardır
}
let sinirKum = null, sonUyariMs = null; // rota nokta mesafeleri (sınır indeksi için), son sesli uyarı zamanı
function hizYaz(hiz) { // km/sa: yalnız gerçek konum kaynağından; benzetimde ya da hız yoksa "–" (sahte değer yok)
  izleme.hizKmh = izleme.kaynak === "konum" && Number.isFinite(hiz) && hiz >= 0 ? Math.round(hiz * 3.6) : NaN;
  rozetYaz(izleme.sinir ?? null, izleme.hizKmh);
}
/** Rozet: sınır levhası + hız; bilinmeyen parça hiç görünmez; aşımda uyarı rengi (+ şalter açıksa 30 sn'de bir sesli uyarı). */
function rozetYaz(sinir, hizKmh, tMs = performance.now()) {
  izleme.sinir = sinir; const r = $("hiz"), asim = asimMi(hizKmh, sinir);
  const hizVar = Number.isFinite(hizKmh); r.hidden = !(mod === "surus" && !varildi && ayar.hizGoster && (hizVar || sinir != null));
  $("hizDeger").textContent = hizVar ? String(hizKmh) : ""; $("hizDeger").hidden = !hizVar; $("hizBirim").hidden = !hizVar || sinir != null;
  $("hizSinir").textContent = sinir ?? ""; $("hizSinir").hidden = sinir == null; r.classList.toggle("asim", asim);
  r.setAttribute("aria-label", `Hız ${Number.isFinite(hizKmh) ? hizKmh + " km/sa" : "bilinmiyor"}, sınır ${sinir ?? "bilinmiyor"}${asim ? ", sınır aşıldı" : ""}`);
  if (asimMi(hizKmh, sinir, ayar.sinirPay) && ayar.sinirUyari && uyariZamani(sonUyariMs, tMs)) { sonUyariMs = tMs; izleme.sinirUyarilari = (izleme.sinirUyarilari ?? 0) + 1; ses.konus("Hız sınırını aştınız", false); }
}
izleme.rotaKadrajda = () => { const ust = $("surusCubuk").getBoundingClientRect().top; return !!rota && rota.nokta.every(([la, lo]) => { const p = harita.project([lo, la]); return p.x >= 0 && p.x <= innerWidth && p.y >= 0 && p.y <= ust; }); }; // test: genel bakışta tüm rota çubuğun üstünde görünür mü
izleme.havaDene = (i, yer) => havaYaz({ hava: { tur: "yagmur", yer } }, i); // test: uzun sokak adıyla hava çipi sığdırma
izleme.rozet = rozetYaz; izleme.halka = () => harita.getPaintProperty("dogruluk", "circle-radius"); // test: sürüş dışı hız göstermek için (gerçek konum hızı Playwright'ta verilemez)
const varisIz = new DurusIzleyici();
let sonA = null, sonKayitMs = 0, anonBas = 0; const bekci = new KonumBekcisi();
const surusKaydiYaz = () => { const k = surusKaydi(asilHedef ?? hedef, aktifMod, Date.now(), asilHedef ? hedef : null); if (k) yaz(ls, "sapak.surus", k); };
const surusKaydiSil = () => { try { ls.removeItem("sapak.surus"); } catch { /* depo kapalı */ } };
let cikis = null; // alışkanlık kaydı: bu sürüşün çıkışı (yalnız varınca yazılır)
let varisSoylendi = false, surusT0 = 0, gecenM = 0, /* yol değişmeden önce gidilen: varış kartı yolculuğun tümünü yazar */ hizRef = null, hizSon = NaN;
/** coords.speed yoksa ardışık konumlardan hız (≥2 sn aralıkta güncellenir; arada son değer). */
function hizBul(p, t) {
  if (Number.isFinite(p.coords.speed)) return p.coords.speed;
  const s = { lat: p.coords.latitude, lon: p.coords.longitude, t, dog: p.coords.accuracy ?? 0 }, v = konumdanHiz(hizRef, s, mesafe);
  if (!hizRef || t - hizRef.t >= 2000) { if (Number.isFinite(v)) hizSon = v; hizRef = s; }
  return hizSon;
}
function ornek(lat, lon, dog, hiz, tMs, yonG = NaN) {
  if (!surus || varildi) return; // yeni rota beklenirken de hız/işaret/kalan yaşar; yalnız yeni istek açılmaz
  sonHiz = hiz; gpsYon = yonG;
  const a = surus.ornekle(lat, lon, dog, hiz, tMs);
  hizYaz(hiz);
  sonA = a; sonA.tMs = tMs;
  const son = rota.nokta.at(-1), karar = sapmaKarari({ sapti: a.sapti, gercek: GERCEK, hedefVar: !!hedef, bekliyor: yenidenBekliyor, tMs, sonYenidenMs, kalanRotaM: a.kalanRotaM, varisSoylendi, hedefUzakM: mesafe([lat, lon], son) });
  goster(a, [lat, lon]);
  if (karar === "varis") { varisYap(); return; }
  if (karar === "yeniRota") { yenidenRota(lat, lon, tMs); return; }
  if (!varisSoylendi && a.kalanRotaM <= 30) varisSoyle();
  if (a.vardi || varisIz.adim(a.kalanRotaM, hiz, tMs)) { varisYap(); return; }
  if (hizliRota && a.ilerlemeM >= hizliSonM) hizliGizle();
  hizliBak(a, lat, lon, tMs);
  if (tMs - sonKayitMs > 60000) { sonKayitMs = tMs; surusKaydiYaz(); }
  const m = rota.manevralar;
  const man = m[1 + (a.anonsIdx >= 0 ? a.anonsIdx : a.manevraIdx)];
  const m2 = a.ardindanIdx >= 0 ? m[1 + a.ardindanIdx] : null, m3 = a.ardindan2Idx >= 0 ? m[1 + a.ardindan2Idx] : null;
  // Metin, ayrıntı süzgeci, tekrar önleme ve öncelikli kuyruk ortak core motorunda (PwaAnons).
  if (a.anons && man && !(varisSoylendi && man.tur === "varis")) { const t = ses.manevra(a.anons, a.manevraKalanM, a.anonsIdx >= 0 ? a.anonsIdx : a.manevraIdx, man, m2, m3, tMs); if (t) izleme.anonslar.push(t); }
}
/** Tek varış cümlesi: çekirdek "Hedefinize ulaştınız" demişse ikincisi söylenmez; kesme yok. */
function varisSoyle() {
  varisSoylendi = true;
  if (varisSesiGerek(izleme.anonslar.slice(anonBas))) { const v = "Hedefinize ulaştınız"; ses.konus(v, false); izleme.anonslar.push(v); }
}
function varisYap() { varildi = true; varisSoyle(); bitir(); }
function bitir() {
  surusKaydiSil(); durum(""); clearInterval(zamanlayici); if (izId != null) navigator.geolocation.clearWatch(izId); izId = null;
  ist = istatistikEkle(ist, (gecenM + toplamM) / 1000, new Date()); yaz(ls, "sapak.ist", ist);
  if (cikis) { yaz(ls, "sapak.gecmis", gecmisEkle(oku(ls, "sapak.gecmis", []), { ...cikis, sn: (Date.now() - cikis.t) / 1000 })); cikis = null; }
  ekranKilit(false); clearTimeout(takipZ);
  $("varisAd").textContent = hedef?.ad?.split(",")[0] ?? rota.manevralar.at(-1)?.sokak ?? ""; $("varisAd").title = $("varisAd").textContent; $("vVaris").textContent = saatYazi(Date.now()); $("vSure").textContent = sureYazi((Date.now() - surusT0) / 1000); $("vKm").textContent = kmYazi(gecenM + toplamM);
  parkSecim = { tur: "yol", kat: 0 }; parkSecCiz(); $("parkSec").hidden = aktifMod !== "car" || !!asilHedef; $("varisDevam").hidden = !asilHedef; $("varisBitir").classList.toggle("sade", !!asilHedef); $("varis").hidden = false; rotaSoluk(true); ucYaz(null); // hedef işareti arabanın üstüne binmesin
   surusUstuGizle(); pusYaz();
  // Konum işareti kartın arkasında kalmasın: kart yüksekliği kadar alt pay.
  if (sonKonum) harita.easeTo({ center: [sonKonum[1], sonKonum[0]], padding: { top: 0, bottom: $("varis").offsetHeight + 24, left: 0, right: 0 }, duration: sureAz(500) });
}
let parkSecim = { tur: "yol", kat: 0 };
function parkSecCiz() { document.querySelectorAll("[data-park-yer]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.parkYer === parkSecim.tur))); $("katSec").hidden = parkSecim.tur !== "otopark"; $("katNo").textContent = String(parkSecim.kat).replace("-", "−"); }
document.querySelectorAll("[data-park-yer]").forEach((b) => { b.onclick = () => { parkSecim.tur = b.dataset.parkYer; parkSecCiz(); }; });
$("katAz").onclick = () => { parkSecim.kat = Math.max(-9, parkSecim.kat - 1); parkSecCiz(); }; $("katCok").onclick = () => { parkSecim.kat = Math.min(9, parkSecim.kat + 1); parkSecCiz(); };
// Bitir: kendiliğinden kapanma yok. Genel görünüm (pitch 0), rota temizlenir, açılış moduna dönülür (Başla yeniden görünmez).
$("varisDevam").onclick = async () => { const h = asilHedef; $("varisDevam").disabled = true; anaEkranaDon(); await hedefSec(h); $("varisDevam").disabled = false; if (rota && hedef === h && mod === "rotalar") $("basla").click(); };
$("varisBitir").onclick = () => {
  if (sonKonum && aktifMod === "car" && !asilHedef) parkYaz({ ...parkYer(sonKonum[0], sonKonum[1], Date.now()), ...parkSecim }); // araçla sürüş bitti: son konum = park yeri (yürüyüş/bisiklette park yeri sayılmaz)
  anaEkranaDon();
};
/** Sürüşü yarıda bitir (alt çubuk "Bitir", konum izni kaybı): konum izleme, ses ve ekran kilidi kapanır, ana ekrana dönülür. Park yeri KAYDEDİLMEZ (yalnız varış kartının Bitir'i kaydeder). */
function surusuKapat(mesaj = "") {
  clearInterval(zamanlayici); zamanlayici = null; if (izId != null) navigator.geolocation.clearWatch(izId); izId = null;
  surusKaydiSil(); ekranKilit(false); clearTimeout(takipZ); ses.sustur(); ses.sifirla(); izleme.kaynak = null; izleme.ani = null;
  anaEkranaDon(); if (mesaj) durum(mesaj, true);
}
$("surusBitir").onclick = () => surusuKapat();
/** Rota ekranında geçici seçilen mod (park yerine yürüyüş dahil) ana ekrana dönünce ayardaki moda döner. */
function modAyarla(m) { aktifMod = m; yuruyusCizgisi(); }
function anaEkranaDon() {
  hizliGizle(); durum(""); modAyarla(ayar.mod);
  $("varis").hidden = true; rotaSoluk(false); altOpaklik(1); surus = null; akis.rota(null); yolGor.bitir(); gecis = null; pay = null; pusYaz(); mod = "acilis"; rota = null; liste = []; hedef = null; araDurak = null; asilHedef = null; $("kamera").hidden = true; rotaYaz(null); altYaz(); $("ara").value = "";
  harita.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
  if (sonKonum) { puckYaz(sonKonum); harita.easeTo({ center: [sonKonum[1], sonKonum[0]], zoom: 15, pitch: 0, bearing: 0, duration: sureAz(600) }); } else harita.easeTo({ pitch: 0, bearing: 0, duration: sureAz(600) });
  ekranGoster();
}
function surusUstuGizle() { hizliGizle(); $("surusCubuk").hidden = true; $("hiz").hidden = true; $("odakla").hidden = true; $("yigin").hidden = true; $("levha").hidden = true; }
let zamanlayici = null, izId = null, sonOrnekMs = 0;
function benzetim() {
  // Örnek iz: rota boyunca sabit hız; sanal saat her adımda 1 sn ilerler (hizlandir ile gerçek aralık kısalır).
  izleme.kaynak = "benzetim";
  const hiz = Math.min(70, Number(param.get("hiz")) || 14), hizlandir = hizKat = Number(param.get("hizlandir")) || 1;
  const toplam = uzunluk(rota.nokta);
  let yol = 0, t = performance.now();
  zamanlayici = setInterval(() => {
    t += 1000; yol = Math.min(toplam, yol + hiz);
    const p = rotadaKes(rota.nokta, yol).nokta;
    ornek(p[0], p[1], 5, yol >= toplam ? 0 : hiz, t); // hız ≤70 (çekirdek HIZ_MAX_MS üstünü sıçrama sayar); son örnek 0: çekirdek varışı hız<VARIS_HIZ_MS ister
  }, 1000 / hizlandir);
}
// Ekranı açık tut (Wake Lock): yalnız sürüşte ve ayar açıksa.
let kilit = null;
async function ekranKilit(ac) {
  if (!ac) globalThis.SapakAndroid?.surus(""); // sürüş bitti: araç ekranı ve bildirim kapanır
  try { if (ac && ayar.ekranAcik && "wakeLock" in navigator) kilit = await navigator.wakeLock.request("screen"); else { await kilit?.release(); kilit = null; } } catch { /* izin/Pil tasarrufu: sürüş etkilenmez */ }
}
// Arka plandan dönüş (sürüş sürüyor): iOS/Android arka planda watchPosition'ı donduruyor/öldürüyor ve ses kuyruğu eskiyor.
// Kuyruk + tekrar-önleme sıfırlanır (eski anonslar okunmaz, güncel manevra bir kez söylenir), izleme baştan kurulur, tek anlık konum mevcut ornek() akışına verilir
// (rotaya oturtma / sapma → yeniden rota orada). Benzetimde gerçek konum yok: yalnız ses sıfırlanır.
function surusToparla() {
  ses.sifirla(); izleme.toparlama = (izleme.toparlama ?? 0) + 1;
  if (izleme.kaynak !== "konum" || !("geolocation" in navigator)) return;
  konumIzle(); konumSor(); bekci.basla(performance.now()); $("zayif").hidden = true; // arkada geçen süre kayıp sayılmaz
}
/** Tek seferlik konum: izleme susunca (duran telefon, iOS) son yeri tazeler. Sonuçsuzsa sessiz: kararı bekçi verir. */
const konumSor = () => navigator.geolocation.getCurrentPosition((p) => { if (surus && !varildi && izleme.kaynak === "konum") konumOrnek(p); }, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && surus && !varildi) { ekranKilit(true); surusToparla(); } });
// watchPosition kurulumu (başlangıç + arka plan dönüşü): eskisi kapatılır, çift izleme olmaz.
function konumIzle() {
  if (izId != null) navigator.geolocation.clearWatch(izId);
  izleme.izleKurulum = (izleme.izleKurulum ?? 0) + 1;
  izId = navigator.geolocation.watchPosition(konumOrnek,
    (e) => { // Canlı modda konum yokken ASLA örnek sürüş başlamaz (sahte ilerleme gerçek yolcuya yanlış yön söyler); yalnız örnek veri modunda benzetim.
      if (!GERCEK) { navigator.geolocation.clearWatch(izId); izId = null; durum("Örnek mod: örnek iz benzetimi."); benzetim(); return; }
      izleme.konumHata = e.code; if (e.code === 1) surusuKapat("Konum izni kapalı: sürüş durdu. Ayarlardan konumu açıp yeniden başla."); }, // geçici hata (2, 3) ekrana yazılmaz: bekçi sorar ve izlemeyi yeniden kurar
    { enableHighAccuracy: true, maximumAge: 0 });
}
function konumOrnek(p) {
  if (kabaKonum(p.coords.accuracy)) { dogrulukYaz(p.coords.latitude, p.coords.longitude, p.coords.accuracy); if (performance.now() - sonOrnekMs > 45000) durum("Konum çok kaba. Telefon ayarlarından Kesin Konum'u aç."); return; } // ağ/baz konumu: işaret, ilerleme ve tahmin saati bozulmaz
  sonOrnekMs = performance.now(); const v = hizBul(p, sonOrnekMs); bekci.ornek(sonOrnekMs, v); yerYaz(p.coords.latitude, p.coords.longitude); dogrulukYaz(p.coords.latitude, p.coords.longitude, p.coords.accuracy); tazeKonum = { k: [p.coords.latitude, p.coords.longitude], t: sonOrnekMs }; ornek(p.coords.latitude, p.coords.longitude, p.coords.accuracy ?? 0, v, sonOrnekMs, p.coords.heading ?? NaN); }
$("basla").onclick = () => {
  ses.kilitAc(); // iOS: konuşma yalnız dokunuştan sonra açılır
  hizliGizle(); hizliMs = performance.now(); yenidenNo++; yenidenBekliyor = false; sonYenidenMs = -1e9; sonOrnekMs = performance.now(); bekci.basla(sonOrnekMs); // önceki sürüşün saatleri taşınmaz
  if (rota.ilk) { asilHedef = hedef; hedef = araDurak; rota = rota.ilk; rotaYaz(rota.nokta); }
  sonHiz = 0; surusKur(); gecenM = 0; surusT0 = Date.now(); cikis = GERCEK && aktifMod === "car" && hedef && !hedef.park ? { t: Date.now(), bas: sonKonum ?? rota.nokta[0], hedef, ong: rota.sureS } : null; baslangicOzeti();
  mod = "surus"; sayfa = null; $("varis").hidden = true; rotaSoluk(false); ekranGoster();
  $("manevra").hidden = true; $("serit").hidden = true; $("sonra").hidden = true; dugmeAc(); sinirKum = null; sonUyariMs = null; rozetYaz(null, NaN);
  sonKonum = null; kalanM = sapakM = NaN; kuzey = ayar.yon === "kuzey"; hizKat = 1; altOpaklik(0); payOlc();
  takipDegistir(true); gecisBaslat((KAMERA[aktifMod] ?? KAMERA.car).sure); if (!kareNo) kare(); ekranKilit(true); sonA = null; sonKayitMs = 0; surusKaydiYaz();
  if (param.has("benzetim") || (!GERCEK && !("geolocation" in navigator))) { benzetim(); return; }
  if (!("geolocation" in navigator)) return surusuKapat("Bu cihazda konum yok: sürüş başlatılamadı.");
  izleme.kaynak = "konum"; onIzle(); // ana ekranın izlemesi kapanır, yerini sürüşünki alır
  konumIzle();
  // GPS boşluğu (tünel): her saniye yalnız gösterim için tahmin (anons üretmez).
  zamanlayici = setInterval(() => {
    if (!surus || varildi || document.hidden) return; const t = performance.now(), b = bekci.tik(t);
    if (b.kur) konumIzle(); if (b.sor) konumSor(); if (b.zayif) $("zayif").hidden = false;
    if (t - sonOrnekMs < 2500) return;
    if (sonA?.sapti) return; // sapmışken tahmin eski rotada yürür: işaret son gerçek konumda, yazı yerinde kalır
    const a = surus.tahmin(t);
    if (a.ilerlemeM > (izleme.ani?.ilerlemeM ?? 0)) goster(a);
    if (sonA && varisIz.adim(a.kalanRotaM ?? sonA.kalanRotaM, sonHiz, t)) varisYap(); // sayfa sessizken (duruyorsa konum gelmeyebilir) 60 sn duruş varışı
  }, 1000);
};

// --- Harita kontrolleri: Konumum; yakınlaştırma düğmesi yok (iki parmak). Sürüşte genel bakış + ses haritaya dokununca 4 sn görünür. ---
let dugmeZ = 0;
function dugmeAc() { $("yigin").classList.add("acik"); clearTimeout(dugmeZ); dugmeZ = setTimeout(() => $("yigin").classList.remove("acik"), 4000); }
let uzunVar = false; harita.on("touchstart", () => { uzunVar = false; });
harita.on("click", (ev) => { if (surus) return dugmeAc(); if (uzunVar) { uzunVar = false; return; } /* uzun basınca açılan kart, parmak kalkınca gelen tıkla değişmesin */ const y = !sayfa && !arama.acik && (mod === "acilis" || mod === "yer") && poi.dokunulan(harita, ev.point); if (y) yerAc(y); }); // haritadaki yere dokununca kartı açılır
uzunBas(harita, ({ lat, lng }, parmak) => { if (surus || sayfa || arama.acik || !GERCEK || (mod !== "acilis" && mod !== "yer")) return; navigator.vibrate?.(10); uzunVar = parmak; const ac = () => { const k = arama.yakin(lat, lng); yerAc({ ad: k ? `${k.ad} yakını` : "İşaretlenen yer", adres: k?.adres, lat, lon: lng }); return k; };
  if (!ac()) { const y = yer; arama.hazirla()?.then(() => { if (yer === y && mod === "yer" && arama.yakin(lat, lng)) ac(); }); } }); $("yigin").addEventListener("click", dugmeAc); $("yigin").addEventListener("focusin", dugmeAc);
$("konumum").onclick = async () => {
  try { const k = await konumAl(); puckYaz(k); harita.flyTo({ center: [k[1], k[0]], zoom: Math.max(harita.getZoom(), 15), duration: 600 }); } catch (err) { durum(err.message); }
};

// --- Çipler: Ev / İş / son hedef (yalnız ad; adres yok) ---
// Boş Ev/İş: arama ekranının "Ev adresini ara" akışı doğrudan açılır; seçince kaydedip geri döner (araekran.js ac("ev", true)).
const evIsGit = (k) => (yerler[k] ? hedefSec(yerler[k]) : arama.ac(k, true));
$("cipEv").onclick = () => evIsGit("ev"); $("cipIs").onclick = () => evIsGit("is"); $("yerEkle").onclick = favoriEkle;
$("cipler").addEventListener("click", (ev) => { const b = ev.target.closest("[data-fav]"); if (b) hedefSec(yerler.kayit[Number(b.dataset.fav)]); });
/** Ana ekran yer şeridi: favori yokken Ev ve İş geniş (adresiyle), favori varken hepsi tek satırda kayar. */
function favCiz() {
  $("cipler").querySelectorAll("[data-fav]").forEach((b) => b.remove()); $("cipler").classList.toggle("serit-y", yerler.kayit.length > 0);
  $("yerEkle").insertAdjacentHTML("beforebegin", yerler.kayit.map((y, i) => `<button class="levha sehir evis" data-fav="${i}" title="${e(y.ad)}">${yerKaro(y)}<b class="tek">${e(y.ad)}</b></button>`).join(""));
}
// --- Öneri levhası: bu saatte buradan genelde gidilen yer (akilli.js). Süre için hedef değişince ya da 5 dakikada bir tek rota sorulur. ---
let tahmin = null; const ayniYer = (a, b) => !!a && !!b && mesafe([a.lat, a.lon], [b.lat, b.lon]) < 150;
function tahminCiz() {
  const k = puckSon && [puckSon[1], puckSon[0]], h = GERCEK ? bilinenHedef(oku(ls, "sapak.gecmis", []), Date.now(), k) : null;
  $("tahmin").hidden = !h; $("cipler").hidden = !!h; if (!h) { tahmin = null; return; }
  if (!tahmin || !ayniYer(tahmin.h, h)) tahmin = { h, t: 0, r: null };
  const eski = Date.now() - tahmin.t >= 5 * 60000; if (eski) tahmin.r = null; // bayat süre gösterilmez
  $("tahminAd").textContent = ayniYer(h, yerler.ev) ? "Ev" : ayniYer(h, yerler.is) ? "İş" : h.ad.split(",")[0];
  const r = tahmin.r, no = r ? anaYol(r) : ""; $("tahmin").dataset.yol = no[0] === "O" ? "otoyol" : no ? "devlet" : "sehir";
  $("tahminSure").textContent = r ? sureYazi(r.sureS) : ""; $("tahminAlt").textContent = r ? [no, nedenMetni(rotaSeridi(r, kumulatif(r.nokta, mesafe)).neden)].filter(Boolean).join(" · ") : "Yol tarifi";
  if (!eski || ayar.mod !== "car") return;
  const bu = tahmin; bu.t = Date.now(); rotaIste(k, h).then((l) => { bu.r = l[0] ?? null; if (tahmin === bu && !$("anaBol").hidden) tahminCiz(); }).catch(() => {});
}
$("tahmin").onclick = () => { if (tahmin) hedefSec({ ...tahmin.h, ad: $("tahminAd").textContent.length > 3 ? tahmin.h.ad : $("tahminAd").textContent }); };
$("cipOrnek").onclick = () => { rota = ORNEK_ROTALAR[0]; rotalariGoster(ORNEK_ROTALAR, "Karaköy (örnek)"); };

// --- Yerler / Profil / Ayarlar (alt sayfanın orta kademesinden açılır) ---
function sekmeAc(k) { sayfa = k === "harita" ? null : k; if (k !== "ayarlar") ayarAlt = null; yerMenu = -1; yerDuzen = yerHepsi = false; if (mod !== "acilis") { mod = "acilis"; } ekranGoster(); sayfaCiz(); if (k === "ayarlar" || k === "profil") bilgiYukle(); }
// Tek kaynak yenilikler.json (kur.mjs dist'e kopyalar, SW kabuğunda): sürüm = ilk girdi; güncellemeden sonraki ilk açılışta o sürümün maddeleri bir kez.
async function yenilikYukle() {
  try { bilgi.yenilikler = await (await fetch("yenilikler.json")).json(); bilgi.surum = bilgi.yenilikler[0]?.surum ?? null; } catch { /* önbellekte de yok: sürüm satırı "–" */ }
}
function yenilikKontrol() {
  const y = bilgi.yenilikler[0]; if (!y || mod === "surus") return;
  const g = gorulenSurum(Object.keys(ls), ls.getItem("sapak.gorulenSurum"));
  if (g && yenilikGoster(g, y.surum)) { $("yenilikIc").innerHTML = yenilikAcilis(y); $("yenilikOnce").hidden = bilgi.yenilikler.length < 2; $("yenilik").hidden = false; }
  if (!g || yenilikGoster(g, y.surum)) ls.setItem("sapak.gorulenSurum", y.surum); // gösterildi (ya da ilk kurulum): bir daha çıkmaz
}
// Gizli tanı (Hakkında › Sürüm satırı: 5 dokunuş ya da uzun basış): tek satır ekran ölçüsü; kişisel veri yok, hiçbir yere gönderilmez. iPhone alt boşluk (47 pt) araştırması için.
let olcuTik = 0, olcuSon = 0, olcuZaman = null;
function olcuGoster() {
  const p = document.createElement("div"); p.style.cssText = "position:absolute;visibility:hidden;width:0;height:100lvh;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)"; document.body.append(p);
  const dv = document.createElement("div"); dv.style.cssText = "position:absolute;visibility:hidden;height:100dvh"; document.body.append(dv);
  const cs = getComputedStyle(p), ios = /OS (\d+(?:[_.]\d+)*)/.exec(navigator.userAgent);
  bilgi.olcu = `screen h ${screen.height} · inner ${innerHeight} · lvh ${Math.round(p.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom))} · dvh ${dv.offsetHeight} · safe ü/a ${parseFloat(cs.paddingTop)}/${parseFloat(cs.paddingBottom)} · iOS ${ios ? ios[1].replace(/_/g, ".") : "–"}`;
  p.remove(); dv.remove(); sayfaCiz();
}
document.addEventListener("pointerdown", (ev) => { if (ev.target.closest?.("[data-olcu]")) olcuZaman = setTimeout(olcuGoster, 700); });
["pointerup", "pointercancel", "pointerleave"].forEach((k) => document.addEventListener(k, () => clearTimeout(olcuZaman)));
// Pencere yalnız boş harita ekranında sorar: sürüşte, sayfa/arama/başka pencere açıkken bekler. "Sonra" denince uygulama 10 dk arkada kalana dek sormaz; Ayarlar › Hakkında satırı durur.
let guncelSonra = false, gizliMs = 0;
const guncelBak = () => {
  const ac = !!bekleyenSw && !guncelSonra && mod === "acilis" && !sayfa && !arama.acik && $("yenilik").hidden && $("soru").hidden, once = $("guncel").hidden;
  $("guncel").hidden = !ac && !onayli; if (ac && once) $("guncel").firstElementChild.focus({ preventScroll: true });
  if (sayfa === "ayarlar") sayfaCiz();
};
const guncelleYukle = () => {
  if (onayli || !bekleyenSw) return; onayli = true; $("guncel").hidden = false;
  $("guncelD").textContent = "Güncelleniyor"; $("guncelD").disabled = $("guncelSonra").disabled = true; $("guncelD").setAttribute("aria-busy", "true");
  bekleyenSw.postMessage("skipWaiting"); setTimeout(() => location.reload(), 10000); // devralma olayı gelmezse pencere takılı kalmasın
};
async function bilgiYukle() {
  await yenilikYukle();
  try { const s = await navigator.storage?.estimate?.(); bilgi.onbellekMB = s?.usage != null ? Math.round(s.usage / 1048576) : null; } catch { bilgi.onbellekMB = null; }
  sayfaCiz();
}
let yerDuzen = false, yerHepsi = false, ornekArac = null; // Yerler: Düzenle açık mı; Sürüş ayarı örneğindeki araç
function sayfaCiz() {
  if (!sayfa) return;
  const kutu = $(`sayfa-${sayfa}`).firstElementChild, y = kutu.scrollTop;
  kutu.innerHTML = sayfa === "yerler" ? yerlerHtml(yerler, new Date(), yerMenu, { konum: sonKonum ?? (sonYerMs > 0 ? oku(ls, "sapak.sonKonum", null) : null), duzen: yerDuzen, hepsi: yerHepsi })
    : sayfa === "profil" ? profilHtml(profil, ist, yerler, ayAnahtari(new Date()))
    : ayarlarHtml(ayar, ayarAlt, { ...bilgi, guncellemeHazir: !!bekleyenSw, wakeLock: "wakeLock" in navigator, trafikVar: GERCEK, sonSayisi: yerler.son.length });
  const orn = kutu.querySelector("[data-ornek-arac]"); if (orn?.dataset.ornekArac) { ornekArac ??= new AracIsaret(); orn.append(ornekArac.el); ornekArac.ciz(...orn.dataset.ornekArac.split(",").map(Number), document.documentElement.dataset.tema === "koyu"); ornekArac.ac(ayar.arac, ayar.aracRenk); }
  kutu.querySelectorAll("[data-arac]").forEach((b) => kucukCiz(b.firstElementChild, b.dataset.arac, ayar.aracRenk));
  kutu.scrollTop = y;
}
// --- Alt sayfa: küçük (ölçülen) · orta (~%52) · ana ekranda tam (üstte güvenli+12 harita) ---
const guvenliUst = () => parseFloat(getComputedStyle($("harita")).scrollPaddingTop) || 0;
let bol = null, kad = [80]; // bol: açık bölüm öğesi (sayfa gizliyken null)
const sGenis = () => bol?.querySelector(".genis");
const taban = () => (bol?.id === "rotaPaneli" ? 1 : 0); // rota panelinde bir de yalnız başlığın göründüğü küçük kademe var: harita açılır
function boylar() {
  if (!bol) return [80];
  const k = bol.querySelector(".kucuk").offsetHeight, g = sGenis(), tam = innerHeight - guvenliUst() - 12, eski = g.style.height;
  g.style.height = ""; const ic = g.scrollHeight; g.style.height = eski; // önceki kademenin boyu ölçüme karışmasın
  if (bol.id === "rotaPaneli") { const s = bol.querySelector(".kucuk"), b = s.querySelector(".bas-sat"); return [Math.round(b.offsetTop + b.offsetHeight + Math.max(10, parseFloat(getComputedStyle(s).paddingBottom))), k, Math.round(Math.min(k + ic, tam))]; }
  return bol.id === "anaBol" ? [k] : [k, Math.round(Math.min(k + ic, tam))]; // ana ekran tek boy: gizli kat yok
}
const yaySayfa = sayfaKur({ el: $("sayfa"), kademeler: () => kad, liste: sGenis,
  asagi() { if (bol?.id !== "yerKart") return false; $("yerKapat").click(); return true; }, // yer kartı aşağı çekilince kapanır
  cizildi(y, boy) {
    const g = sGenis(); if (!g) return;
    const o = Math.max(0, Math.min(1, (boy - kad[taban()]) / Math.min(120, kad[taban() + 1] - kad[taban()] || 1))); g.style.opacity = o; g.style.visibility = o > 0.02 ? "visible" : "hidden";
    const ko = bol.id === "rotaPaneli" ? 0 : Math.max(0, Math.min(1, 1 - (boy - (kad[1] ?? kad[0])) / 60)); $("konumum").style.opacity = ko; $("konumum").style.visibility = ko > 0.02 ? "visible" : "hidden";
  },
  degisti(no) { const t = taban(); if (no <= t) $("rotaPaneli").classList.remove("cikis"); kad = boylar(); const g = sGenis(); if (g) g.style.height = `${kad.at(-1) - kad[t]}px`; $("sayfa").classList.toggle("acik", no > t); $("sayfa").classList.toggle("ufak", no < t); $("sayfa").classList.toggle("tam", no === kad.length - 1); $("cikD").setAttribute("aria-expanded", String(no > t)); if (no > t && bol?.id === "rotaPaneli") planYukle(); } });
/** Tutamaç: küçükse normal boya, normalse en büyüğe, büyükse normale. */
const kademeGec = () => yaySayfa.kademeyeGit(yaySayfa.durum.no === taban() && kad.length > taban() + 1 ? taban() + 1 : taban());
$("tutamac").onclick = kademeGec;
$("rotaPaneli").querySelector(".bas-sat").addEventListener("click", (ev) => { if (yaySayfa.durum.no < taban()) { ev.stopPropagation(); yaySayfa.kademeyeGit(taban()); } }, true); // küçültülmüş başlığa dokununca açılır
const sayfaBoyu = () => (bol ? kad[Math.min(yaySayfa.durum.no, kad.length - 1)] : 0);
/** İçerik ya da ekran değişince kademeler yeniden ölçülür; sayfa bulunduğu kademede kalır. */
function sayfaBoyla() {
  if (!bol) return;
  const yeni = boylar(), no = Math.min(yaySayfa.durum.no, yeni.length - 1);
  if (yeni.join() === kad.join() && no === yaySayfa.durum.no) return;
  kad = yeni; yaySayfa.kademeyeGit(no);
}
const boyGozle = new ResizeObserver(sayfaBoyla);
document.querySelectorAll("#sayfa .kucuk, #sayfa .genis > *").forEach((x) => boyGozle.observe(x));
let surusHarita = false; // harita sürüş kipinde mi (yer adsız)
function ekranGoster() {
  guncelBak();
  const s = !!sayfa && mod === "acilis", ac = mod === "acilis" && !s && !arama.acik, ro = mod === "rotalar", su = mod === "surus";
  ["yerler", "profil", "ayarlar"].forEach((k) => { const x = $(`sayfa-${k}`); x.hidden = sayfa !== k || !s; if (x.hidden) x.classList.remove("geriden"); });
  if (mod !== "yer" && yerIsaret) yerBirak();
  const yeni = s || su || arama.acik ? null : ro ? $("rotaPaneli") : mod === "yer" ? $("yerKart") : $("anaBol");
  $("anaBol").hidden = !ac; $("arama").hidden = !ac; $("cipler").hidden = !ac; $("ayarD").hidden = !ac; $("rotaPaneli").hidden = !ro; $("yerKart").hidden = mod !== "yer"; $("surusCubuk").hidden = !su;
  $("sayfa").hidden = !yeni; uc?.getElement().classList.toggle("adsiz", su);
  $("yigin").hidden = !su; $("levha").hidden = !su;
  if (ac) favCiz();
  for (const [id, y, ad] of [["cipEv", yerler.ev, "Ev"], ["cipIs", yerler.is, "İş"]]) { const t = y?.ad ? `${ad}: ${y.ad}` : `${ad} ekle`; $(id).setAttribute("aria-label", t); $(id).title = t; $(id).classList.toggle("ekle", !y); $(`${id}Alt`).textContent = y?.ad ? (y.ad === ad ? "Yol tarifi" : adresKisa(y.ad)) : "Adres ekle"; }
  if (ac) tahminCiz();
  rozetYaz(izleme.sinir ?? null, izleme.hizKmh ?? NaN); if (!su) $("odakla").hidden = true;
  $("cipOrnek").hidden = GERCEK;
  if (su !== surusHarita) poi.surusKipi(harita, surusHarita = su);
  if (yeni !== bol) { bol = yeni; if (bol) { sGenis().scrollTop = 0; kad = boylar(); yaySayfa.yerlestir(taban()); } } else sayfaBoyla();
  balonlariYenile(); altHesapla();
}
// Hız rozeti ve Odakla sürüş çubuğunun üstüne oturur.
function altHesapla() {
  const sc = $("surusCubuk"); if (!sc.hidden) document.documentElement.style.setProperty("--ust-bar", `${Math.round(innerHeight - sc.getBoundingClientRect().top)}px`);
}
new ResizeObserver(altHesapla).observe($("surusCubuk")); addEventListener("resize", () => { altHesapla(); if (bol) { kad = boylar(); yaySayfa.yerlestir(Math.min(yaySayfa.durum.no, kad.length - 1)); } }); // ekran dönünce kademe boyu aynı kalsa da yeri değişir

// --- Ayarlar: her seçenek gerçekten bağlı ---
const DEGER = { sinirPay: [0, 5, 10], mod: ["car", "pedestrian", "bicycle"], alt: [1, 2, 3], ses: ["ac", "uyari", "kapali"], sesKisi: ["kadin", "erkek"], tema: ["sistem", "acik", "koyu"], takipS: [5, 10, 0], yon: ["surus", "kuzey"] };
function ayarUygula(k) {
  kaydet();
  if (k === "tema") temaUygula();
  if (k === "bina3b") { bina3bAc(harita, ayar.bina3b); }
  if (k === "arac" || k === "aracRenk") aracIs.ac(ayar.arac, ayar.aracRenk);
  if (k === "trafik") trafikUygula();
  if (k === "ses") { ses.ayrintiDegistir(ayrintiDuzeyi(ayar)); ses.acik = ayar.ses !== "kapali"; if (!ses.acik) ses.sustur(); sesTusYaz(); }
  if (k === "sesKisi") sesYukle();
  if (k === "duzey") ses.duzey = ayar.duzey / 100;
  if (k === "sinirUyari") sonUyariMs = null;
  if (k === "buyukYazi") { yaziUygula(); ekranGoster(); }
  if (k === "hizGoster") rozetYaz(izleme.sinir ?? null, izleme.hizKmh ?? NaN);
  if (k === "ekranAcik" && mod === "surus") ekranKilit(true);
  if (k === "mod" && mod !== "rotalar") aktifMod = ayar.mod;
  sayfaCiz();
}
function kaydirici(k, ev) {
  const r = k.getBoundingClientRect(), min = Number(k.dataset.min), max = Number(k.dataset.max), key = k.dataset.k, adim = 10;
  const ham = min + Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * (max - min), v = Math.round(ham / adim) * adim;
  const yeni = Math.min(max, Math.max(min, v)); if (yeni === ayar[key]) return; ayar[key] = yeni;
  const p = ((yeni - min) / (max - min)) * 100; k.querySelector(".kdolu").style.width = `${p}%`; k.querySelector(".ktopuz").style.left = `${p}%`; k.setAttribute("aria-valuenow", String(yeni));
  const d = k.closest(".blok")?.querySelector(".metin .alt"); if (d) d.textContent = String(yeni);
  kaydet(); ses.duzey = yeni / 100;
}
document.addEventListener("pointerdown", (ev) => { const k = ev.target.closest(".kay[data-k]:not([aria-disabled])"); if (!k) return; k.setPointerCapture(ev.pointerId); k.classList.add("is-surukle"); kaydirici(k, ev); k._s = true; });
document.addEventListener("pointermove", (ev) => { const k = ev.target.closest?.(".kay[data-k]"); if (k?._s) kaydirici(k, ev); });
document.addEventListener("pointerup", (ev) => { const k = ev.target.closest?.(".kay[data-k]"); if (k) { k._s = false; k.classList.remove("is-surukle"); sayfaCiz(); } });
document.addEventListener("click", async (ev) => {
  const t = ev.target, c = (s) => t.closest(s);
  let h;
  if (c("[data-yenilik-tamam]")) {
    const y = !$("yenilikOnce").hidden; if ($("yenilikIc").querySelector("[data-teklif-devam]")) surusKaydiSil(); $("yenilik").hidden = true; // yenilikler kapandı (yarım yolculuk teklifi değil): eski kurulumda yeniden ekleme adımları bir kez
    if (y && bilgi.eskiKurulum && !ls.getItem("sapak.kurulumGoruldu")) { ls.setItem("sapak.kurulumGoruldu", "1"); ayarAlt = "kurulum"; return sekmeAc("ayarlar"); }
    guncelBak(); return;
  }
  if (c("#yenilikOnce")) { $("yenilik").hidden = true; ayarAlt = "yenilikler"; return sekmeAc("ayarlar"); }
  if (c("[data-olcu]")) { const n = Date.now(); olcuTik = n - olcuSon < 2000 ? olcuTik + 1 : 1; olcuSon = n; if (olcuTik >= 5) { olcuTik = 0; olcuGoster(); } return; }
  if ((h = c("[data-sekme]"))) { if (sayfa && h.dataset.sekme !== "harita" && !c(".sd")) ileri(); return sekmeAc(h.dataset.sekme); }
  if (!sayfa) return;
  if ((h = c(".salter[data-k]:not(:disabled)"))) { ayar[h.dataset.k] = !ayar[h.dataset.k]; return ayarUygula(h.dataset.k); }
  if ((h = c(".seg button[data-k]:not(:disabled)"))) { const k = h.dataset.k; ayar[k] = DEGER[k][Number(h.dataset.i)]; if (k === "mod") aktifMod = ayar.mod; return ayarUygula(k); }
  if ((h = c("[data-arac]"))) { ayar.arac = h.dataset.arac; return ayarUygula("arac"); }
  if ((h = c("[data-arac-renk]"))) { ayar.aracRenk = h.dataset.aracRenk; return ayarUygula("aracRenk"); }
  if ((h = c("[data-adim]:not(:disabled)"))) { const [k, d] = h.dataset.adim.split(":"); ayar[k] = Math.min(100, Math.max(0, ayar[k] + Number(d))); return ayarUygula(k); }
  if ((h = c("[data-git]"))) { if (!c(".sd")) ileri(); ayarAlt = h.dataset.git; return sayfaCiz(); }
  if (c("[data-geri]")) { ayarAlt = null; return sayfaCiz(); }
  if ((h = c("[data-islem]"))) return islem(h.dataset.islem);
  if ((h = c("[data-yer]"))) { const k = h.dataset.yer, y = k === "ev" ? yerler.ev : k === "is" ? yerler.is : yerler[k.startsWith("kayit:") ? "kayit" : "son"][Number(k.split(":")[1])]; return y ? hedefSec(y) : arama.ac(k, true); }
  if (c("[data-hepsi]")) { yerHepsi = true; return sayfaCiz(); }
  if (c("[data-duzen]")) { yerDuzen = !yerDuzen; return sayfaCiz(); }
  if (c("[data-fav-ekle]")) return favoriEkle(); if ((h = c("[data-fav-duz]"))) return favoriAc(yerler.kayit[Number(h.dataset.favDuz)]);
  if ((h = c("[data-yer-ac]"))) return arama.ac(h.dataset.yerAc, true); // Ev/İş boşken ekle, doluyken değiştir
  if ((h = c("[data-park]"))) {
    const a = h.dataset.park;
    if (a === "sil") { const once = yerler.park; parkYaz(null); geriAlGoster("Park yeri silindi", () => { parkYaz(once); sayfaCiz(); }); return sayfaCiz(); }
    if (a === "git" && yerler.park) { modAyarla("pedestrian"); return hedefSec({ ...yerler.park, park: true }); } // yürüme rotası; son gidilenlere yazılmaz
    if (a === "yap") { try { const k = await konumAl(); parkYaz(parkYer(k[0], k[1], Date.now())); } catch (err) { durum(err.message); } return sayfaCiz(); }
  }
  if ((h = c("[data-menu]"))) { const i = Number(h.dataset.menu); yerMenu = yerMenu === i ? -1 : i; return sayfaCiz(); }
  if ((h = c("[data-eylem]"))) {
    const [a, i] = h.dataset.eylem.split(":"), y = yerler.son[Number(i)]; if (!y) return;
    if (a === "ev" || a === "is") { const once = yerler[a], yazik = (v) => { yerler[a] = v; yaz(ls, `sapak.${a}`, v); }; yazik({ ad: y.ad, lat: y.lat, lon: y.lon }); if (once) geriAlGoster(a === "ev" ? "Ev değişti" : "İş değişti", () => { yazik(once); ekranGoster(); sayfaCiz(); }); } else if (a === "kayit") { yerMenu = -1; const f = yerler.kayit.filter((k) => k.lat !== y.lat || k.lon !== y.lon); return f.length < yerler.kayit.length ? favSil(f) : favoriAc(y); } else return listedenSil("son", Number(i));
    yerMenu = -1; return sayfaCiz();
  }
});
/** Kabuğu service worker ağdan yeniden doldurur; dolmadan eskisi silinmez (yoksa çevrimdışı açılış sonraki sürüme dek bozulurdu). */
function kabukYenile(sw, zamanMs = 30000) {
  if (!sw) return Promise.resolve(true); // kabuk yok: sayfa zaten ağdan
  return new Promise((ok) => { const k = new MessageChannel(); setTimeout(() => ok(false), zamanMs); k.port1.onmessage = (e) => { k.port1.close(); ok(e.data === true); }; sw.postMessage("kabukYenile", [k.port2]); });
}
/** Uygulama içi soru: alan verilirse yazılanı, verilmezse true döner; vazgeçilirse null. */
function sor({ bas, alt = "", tamam, alan }) {
  $("soruBas").textContent = bas; $("soruAlt").textContent = alt; $("soruAlt").hidden = !alt; $("soruTamam").textContent = tamam; const g = $("soruAlan"); g.hidden = !alan; if (alan) { g.value = alan.deger ?? ""; g.inputMode = alan.tur ?? "text"; g.setAttribute("aria-label", bas); }
  $("soru").hidden = false; (alan ? g : $("soruTamam")).focus();
  return new Promise((ok) => { const bit = (v) => { $("soru").hidden = true; ok(v); }; $("soruForm").onsubmit = (ev) => { ev.preventDefault(); bit(alan ? g.value : true); }; $("soruVaz").onclick = () => bit(null); $("soru").onkeydown = (ev) => { if (ev.key === "Escape") bit(null); }; });
}
async function islem(ad) {
  if (ad === "sesYukle") return sesYukle();
  if (ad === "dinle") { ses.kilitAc(); ses.dene(); return; }
  if (ad === "sil" && await sor({ bas: "Geçmiş silinsin mi?", alt: "Gittiğin yerler ve öğrenilen alışkanlıklar silinir. Geri alınamaz.", tamam: "Sil" })) { yerler.son = []; yaz(ls, "sapak.son", []); surusKaydiSil(); yolSil().catch(() => {}); try { ls.removeItem("sapak.sonKonum"); ls.removeItem("sapak.gecmis"); } catch { /* depo kapalı */ } }
  else if (ad === "onbellek" && await sor({ bas: "Önbellek temizlensin mi?", alt: "Uygulama yeniden yüklenir. Yerlerin ve ayarların kalır.", tamam: "Temizle" })) { if (await kabukYenile(navigator.serviceWorker?.controller)) location.reload(); else durum("Yenilenemedi. Bağlantını denetle."); return; }
  else if (ad === "yedekAl") {
    const f = new File([yedekYaz(ls, Date.now())], `yol-yedek-${new Date().toISOString().slice(0, 10)}.json`, { type: "application/json" });
    const paylasti = !!navigator.canShare?.({ files: [f] }) && await navigator.share({ files: [f] }).then(() => true, (h) => h?.name === "AbortError"); // vazgeçme dışındaki hatada dosya iner
    if (!paylasti) { const u = URL.createObjectURL(f), l = document.createElement("a"); l.href = u; l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
    return;
  } else if (ad === "yedekYukle") {
    const g = document.createElement("input"); g.type = "file"; g.accept = ".json,application/json";
    g.onchange = async () => {
      const m = g.files[0] && g.files[0].size < 2e6 ? await g.files[0].text() : ""; if (!await sor({ bas: "Yedek yüklensin mi?", alt: "Bu telefondaki yerler ve ayarlar yedektekilerle değişir.", tamam: "Yükle" })) return;
      const n = yedekYukle(ls, m); if (n) location.reload(); else durum(n === 0 ? "Telefonda yer yok. Kayıtların değişmedi." : "Bu dosya bir yedek değil.");
    };
    g.click(); return;
  }
  else if (ad === "adres") { const u = new URL("./", location.href).href; await navigator.clipboard.writeText(u).then(() => durum("Adres kopyalandı. Safari'de yapıştır."), () => durum(u)); setTimeout(() => durum(""), 6000); return; }
  else if (ad === "yukle") guncelleYukle();
  else if (ad === "guncelle") {
    bilgi.guncelleme = "Denetleniyor…"; sayfaCiz();
    try { const k = await navigator.serviceWorker?.getRegistration(); if (!k) bilgi.guncelleme = "Çevrimdışı kabuk kayıtlı değil"; else { await k.update(); bilgi.guncelleme = "Denetlendi · yeni sürüm varsa yüklenir"; } } catch { bilgi.guncelleme = "Bağlantı yok · yeniden dene"; }
  } else if (ad === "lisans") bilgi.lisansAcik = !bilgi.lisansAcik;
  else if (ad === "yakitL" || ad === "yakitTL") {
    const l = ad === "yakitL", v = await sor({ bas: l ? "Yakıt tüketimi" : "Yakıt fiyatı", alt: l ? "100 kilometrede kaç litre? Boş bırakırsan maliyet görünmez." : "Litresi kaç TL? Boş bırakırsan maliyet görünmez.", tamam: "Kaydet", alan: { deger: ayar[ad] ?? "", tur: "decimal" } });
    if (v != null) { ayar[ad] = ayarSayi(v, l ? 1 : 1, l ? 40 : 500); kaydet(); satirlariKur(); rotaPaneliYaz(); }
  } else if (ad === "kimlik") { const a = await sor({ bas: "Adın", tamam: "Kaydet", alan: { deger: profil.ad } }); if (a != null) { profil.ad = a.trim().slice(0, 40); const r = await sor({ bas: "Aracının adı", alt: "Örnek: Beyaz Clio", tamam: "Kaydet", alan: { deger: profil.arac } }); if (r != null) profil.arac = r.trim().slice(0, 40); yaz(ls, "sapak.profil", profil); } }
  sayfaCiz(); if (ad === "sil") bilgiYukle();
}

$("ara").disabled = !GERCEK; $("arama").onclick = () => { if (GERCEK) arama.ac(); };
// alan salt okunur: dokununca tam ekran arama
if (!GERCEK) $("ara").placeholder = "Örnek mod · arama kapalı";
setInterval(temaUygula, 60000); // gün doğumu/batımı: dakikada bir yeniden hesapla
temaUygula(); yaziUygula();
if (GERCEK) { mod = "acilis"; $("basla").disabled = true; } else { mod = "rotalar"; liste = ORNEK_ROTALAR; $("hedefAd").textContent = "Karaköy (örnek)"; satirlariKur(); balonlariYenile(); rotaPaneliYaz(); }
// Açılış: harita her zaman konumunda. iPhone ana ekran uygulamasında permissions.query her açılışta "prompt" döndüğü için
// izin durumuna bakılmaz, konum doğrudan istenir; kullanıcı bu arada haritayı kaydırdıysa odak çalınmaz.
let haritaElle = false; harita.on("dragstart", () => { haritaElle = true; });
// Sürüş dışında da konum canlı izlenir (yalnız uygulama öndeyken): nokta güncel kalır, Başla'ya basınca konum hazırdır.
let onIz = null;
function onIzle() {
  const ac = GERCEK && !surus && !document.hidden && !!puckSon && !param.has("konum") && "geolocation" in navigator;
  if (ac && onIz == null) onIz = navigator.geolocation.watchPosition((p) => { if (surus || kabaKonum(p.coords.accuracy)) return; const k = [p.coords.latitude, p.coords.longitude]; tazeKonum = { k, t: performance.now() }; yerYaz(...k); dogrulukYaz(...k, p.coords.accuracy); puckYaz(k); }, () => {}, { enableHighAccuracy: true, maximumAge: 0 });
  else if (!ac && onIz != null) { navigator.geolocation.clearWatch(onIz); onIz = null; }
}
document.addEventListener("visibilitychange", () => { tazeKonum = null; onIzle(); }); setInterval(onIzle, 2000); // arkada geçen sürede yer değişmiş olabilir: eski konum kullanılmaz
aracIs.ac(ayar.arac, ayar.aracRenk); // Başla'dan önce insin
const acilisOdak = () => konumAl().then((k) => { if (mod !== "acilis") return; puckYaz(k); if (!$("anaBol").hidden) tahminCiz(); if (!haritaElle) harita.easeTo({ center: [k[1], k[0]], zoom: 16, pitch: 45, duration: sonYerVar ? sureAz(600) : 0 }); }).catch(() => {});
if (GERCEK) acilisOdak();
navigator.storage?.persist?.().catch(() => {}); // kayıtlar, telefon yer açarken silinmesin
document.addEventListener("visibilitychange", () => { if (GERCEK && !document.hidden && mod === "acilis") { haritaElle = false; acilisOdak(); } }); // uygulamaya dönüş: yine konumunda
ekranGoster();
// --- Hareketler (jest.js): sayfalar kenardan geri çekilir, listeler kaydırılıp silinir, alttan açılanlar aşağı çekilince kapanır ---
const onceki = () => { const s = sayfa, a = ayarAlt; return { geri: () => $(`sayfa-${s}`).querySelector(".ust .sd").click(), al: () => { sayfa = s; ayarAlt = a; ekranGoster(); sayfaCiz(); } }; };
kenarGeri(document.body, () => {
  if (["yenilik", "soru", "guncel", "yerDuz"].some((k) => !$(k).hidden)) return null;
  if (arama.acik) return arama.haritada ? null : { sayfa: $("sayfa-ara"), geri: () => $("sayfa-ara").querySelector("[data-geri]").click() };
  if (!sayfa || mod !== "acilis") return null; const o = onceki(); return { sayfa: $(`sayfa-${sayfa}`), geri: o.geri, al: ayarAlt || sayfa === "profil" ? o.al : null };
});
let silinen = null, silZ = 0;
function geriAlGoster(mesaj, al) { silinen = al; const g = $("geriAlt"); g.querySelector(".m").textContent = mesaj; g.hidden = false; clearTimeout(silZ); silZ = setTimeout(() => { g.hidden = true; silinen = null; }, 5000); }
$("geriAlt").querySelector("button").onclick = () => { silinen?.(); silinen = null; $("geriAlt").hidden = true; };
function listedenSil(t, i) {
  const l = [...yerler[t]], y = l.splice(i, 1)[0], once = yerler[t], yazik = (v) => { yerler[t] = v; yaz(ls, `sapak.${t}`, v); yerMenu = -1; ekranGoster(); sayfaCiz(); };
  yazik(l); geriAlGoster(`“${y.ad.split(",")[0]}” silindi`, () => yazik(once));
}
satirKaydir($("sayfa-yerler"), "[data-kay]", (r) => { const [t, i] = r.dataset.kay.split(":"); listedenSil(t, Number(i)); });
satirKaydir($("sayfa-ara"), ".ara-sat:has([data-sil])", (r) => r.querySelector("[data-sil]").click());
asagiKapat($("yenilik"), $("yenilik").firstElementChild, () => $("yenilikAlt").click(), () => $("yenilikIc"));
asagiKapat($("soru"), $("soruForm"), () => $("soruVaz").click());
asagiKapat($("varis"), $("varis").firstElementChild, () => ($("varisDevam").hidden ? $("varisBitir") : $("varisDevam")).click());
asagiKapat($("hizliOneri"), $("hizliOneri"), () => $("hizliKal").click());
yanaGec($("rListe"), (y) => { const r = liste[liste.indexOf(rota) + y]; if (r) rotaSec(r); });
{ let y0 = null; const c = $("surusCubuk"); c.addEventListener("pointerdown", (e) => { y0 = e.clientY; }); c.addEventListener("pointerup", (e) => { if (y0 != null && y0 - e.clientY > 24) dugmeAc(); y0 = null; }); }
geriTusu(() => window.__sapakGeri());
/** Alt sayfaya geçiş: eskisi altta dururken yenisi sağdan gelir. */
function ileri() { const s = $(`sayfa-${sayfa}`), k = kopya(s); k.classList.add("altta"); s.classList.remove("geriden"); s.style.animation = "none"; void s.offsetWidth; s.style.animation = ""; setTimeout(() => k.remove(), 300); } // aynı öğede "gir" hareketi baştan oynar
/** Geri düğmesi: sayfa sağa kayarak gider; açılan sayfa sağdan gelir (stil.css .ekran). */
document.addEventListener("click", (ev) => { const b = ev.target.closest("main.ekran .ust .sd,#sayfa-ara header .sd"); if (!b || !ev.isTrusted || document.querySelector(".kopya") || arama.haritada) return; const s = b.closest("main"), k = kopya(s); s.classList.remove("geriden"); void s.offsetWidth; s.classList.add("geriden"); sur(k, "translate3d(0px,0,0)", `translate3d(${innerWidth}px,0,0)`).then(() => { k.remove(); if (s.classList.contains("ara")) s.classList.remove("geriden"); }); }, true); // öbür sayfalarda sınıf sayfa gizlenince kalkar: açıkken kalkarsa "gir" hareketi yeniden oynar
// test/kıyas bağlantıları (yalnız bu sayfa): ?sekme=yerler|profil|ayarlar[-alt], ?baslat=1 (sürüşü başlat)
if (param.get("sekme")) { const [k, alt] = param.get("sekme").split("-"); ayarAlt = alt || null; sekmeAc(k); }
if (param.has("baslat") && !$("basla").disabled) $("basla").click();

/** Sürüşte sayfa kapandıysa (2 saatten yeni kayıt) kısa teklif; kayıt yalnız yanıtlanınca silinir: sayfa yanıtsız yenilenirse yine sorulur. */
function teklifKontrol() {
  const k = surusTeklifi(oku(ls, "sapak.surus", null), Date.now()); if (!k) { yolSil().catch(() => {}); return surusKaydiSil(); } // sürüşte kapatılmış uygulamadan kalan karolar
  if (mod !== "acilis" || !$("yenilik").hidden) return;
  $("yenilikIc").innerHTML = `<h2 id="yenilikBas">Yolculuğa devam et</h2><p class="ab">${e(k.ad)}${k.durak ? `, önce ${e(adresKisa(k.durak.ad))}` : ""}</p><button class="dug dug-1" data-teklif-devam>Devam et</button>`; $("yenilikOnce").hidden = true; $("yenilikAlt").textContent = "Vazgeç"; $("yenilikAlt").className = "dug";
  $("yenilik").hidden = false;
  $("yenilikIc").querySelector("[data-teklif-devam]").onclick = () => { surusKaydiSil(); $("yenilik").hidden = true; aktifMod = k.mod; yuruyusCizgisi(); hedefSec({ ad: k.ad, lat: k.lat, lon: k.lon }, false, k.durak ?? null); };
}
yenilikYukle().then(yenilikKontrol).then(teklifKontrol);
// --- Service worker: çevrimdışı kabuk. Yeni sürüm kendiliğinden devralmaz: "waiting" olunca (ilk kurulum hariç) ortada pencere sorar,
// dokununca SW'ye skipWaiting gider, controllerchange'te sayfa bir kez yenilenir. Denetim: açılış, görünür olunca, saatte bir. ---
if ("serviceWorker" in navigator) {
  let yenilendi = false;
  navigator.serviceWorker.register("sw.js").then((k) => {
    izleme.swKayitli = true;
    const bekliyor = (w) => { if (w && navigator.serviceWorker.controller) { bekleyenSw = w; guncelBak(); } }; // denetleyici yoksa ilk kurulum: sorulmaz
    bekliyor(k.waiting);
    // İlk kurulum (updatefound anında etkin worker yok) güncelleme değildir: clients.claim ile "installed" olayı yarışıp soruyu çıkarıyordu.
    k.addEventListener("updatefound", () => { const w = k.installing, ilk = !k.active; w?.addEventListener("statechange", () => { if (w.state === "installed" && !ilk) bekliyor(w); }); });
    const denetle = () => k.update().catch(() => {});
    denetle(); setInterval(denetle, 3600000);
    document.addEventListener("visibilitychange", () => { if (document.hidden) { gizliMs = Date.now(); return; } if (Date.now() - gizliMs > 6e5) guncelSonra = false; denetle(); guncelBak(); });
  }).catch(() => { /* hata.js unhandledrejection değil: kayıt başarısızsa çevrimdışı kabuk yok, uygulama çalışır */ });
  $("guncelD").onclick = guncelleYukle; $("guncelSonra").onclick = () => { guncelSonra = true; guncelBak(); };
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (onayli && !yenilendi) { yenilendi = true; location.reload(); } });
}
window.__sapakAcildi = true; document.getElementById("acilamadi")?.remove(); // tema-erken.js: bu satıra gelinmediyse "Sapak açılamadı" ekranı çıkar
