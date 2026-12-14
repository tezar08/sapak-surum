// Sapak PWA: tek sayfa. Sürüş kararı ortak Kotlin core'dan (window.core, PwaKopru.kt); burada yalnız ekran, konum ve ses.
// Ekranlar onaylı telefon tasarımından (stil.css, sayfalar.js): açılış, rota seçimi, sürüş, Yerler, Profil, Ayarlar.
import { hataDinle, hatalar } from "./hata.js";
import { ORNEK_ROTALAR } from "./veri.js";
import { Ses } from "./anons.js";
import { Noral, kurulu as noralKurulu, indir as noralIndir, TOPLAM_MB } from "./noral.js";
import { sesleriSirala } from "./sesmetin.js";
import { rotadaKes, uzunluk, mesafe, rotaYonu, aciFark, zoomKademe, ZOOM_KADEME } from "./geo.js";
import { ARAC_URL } from "./ayar.js";
import { cizgiVeri, cokCizgiVeri, kullaniciJesti, kumulatif, noktaIndeksi, gecerliSinir, asimMi, uyariZamani, ZAYIF_KONUM_M, metrePiksel0, geceMi, manevraMetni, konumdanHiz, rotaSatirlari, farkMetni } from "./mantik.js";
import { rotalariCoz } from "./tomtom.js";
import { aramaKur } from "./araekran.js";
import { ayarYukle, ayarKaydet, ayrintiDuzeyi, oku, yaz, sonEkle, kayitDegistir, istatistikEkle, ayAnahtari, yenilikGoster, gorulenSurum, parkYer } from "./depo.js";
import * as poi from "./poi.js";
import { sahneUygula, sahneUret, bina3bAc, SAHNE_MIN_ZOOM } from "./sahne.js";
import { ayarlarHtml, profilHtml, yerlerHtml, sekmeSimge, e } from "./sayfalar.js";

const GERCEK = !!ARAC_URL; // araç adresi varsa gerçek yol verisi; yoksa örnek veri modu

hataDinle();
const $ = (id) => document.getElementById(id);
const param = new URLSearchParams(location.search);
const ls = localStorage;
const izleme = { haritaHazir: false, rotaCizildi: false, rotaOge: -1, takip: true, ani: null, anonslar: [], kaynak: null, swKayitli: false, hatalar };
window.__sapak = izleme; // duman testinin okuduğu durum (konum/anahtar içermez)

// --- Durum: ayar + yerel veri (tek kaynak localStorage) ---
const ayar = ayarYukle(ls);
const yerler = { ev: oku(ls, "sapak.ev", null), is: oku(ls, "sapak.is", null), son: oku(ls, "sapak.son", []), kayit: oku(ls, "sapak.kayit", []), park: oku(ls, "sapak.park", null) };
let ist = oku(ls, "sapak.ist", { km: 0, surus: 0, ay: {} });
const profil = oku(ls, "sapak.profil", { ad: "", arac: "" });
const kaydet = () => ayarKaydet(ls, ayar);
// Park ettiğim yer: haritada küçük P (arama sonucu simgesiyle aynı .kat.igne, otopark glifi). Yalnız yerelde; tek kayıt.
let parkMarker = null;
const P_YOL = "M6.6 3.2h7a5.6 5.6 0 0 1 0 11.2h-3.2v6.4H6.6zM10.4 6.6v4.4h3a2.2 2.2 0 0 0 0-4.4z"; // simge/kategori.svg k-otopark
function parkCiz() {
  parkMarker?.remove(); parkMarker = null;
  if (!yerler.park) return;
  const el = document.createElement("div"); el.className = "park-isaret"; el.setAttribute("aria-label", "Park ettiğim yer");
  el.innerHTML = `<span class="kat igne" data-aile="arac"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><path d="${P_YOL}"/></svg></span>`;
  parkMarker = new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -4] }).setLngLat([yerler.park.lon, yerler.park.lat]).addTo(harita);
}
function parkYaz(p) { yerler.park = p; if (p) yaz(ls, "sapak.park", p); else ls.removeItem("sapak.park"); parkCiz(); }
let mod = "acilis", sayfa = null, ayarAlt = null, yerMenu = -1, aktifMod = ayar.mod; // mod: acilis | rotalar | surus
const bilgi = { surum: null, yenilikler: [], onbellekMB: null, guncelleme: null, lisansAcik: false };
let onayli = false, bekleyenSw = null; // indirilmiş ama devralmamış yeni service worker ("Güncelleme hazır" hapı)

// --- Tema: Sistem / Açık / Koyu ---
const STIL = "https://tiles.openfreemap.org/styles/liberty"; // açık/koyu fark sahne.js paletinden gelir
const temaParam = ["acik", "koyu"].includes(param.get("tema")) ? param.get("tema") : null; // test/kıyas: ?tema=acik|koyu (kaydedilmez)
// "Otomatik" = gün doğumu/batımı (konum varsa onun, yoksa İstanbul); sistem temasına bakılmaz. ?simdi=ISO yalnız test içindir.
let temaKonum = [41.01, 28.97];
const simdi = () => (param.get("simdi") ? new Date(param.get("simdi")) : new Date());
const etkinTema = () => temaParam || (ayar.tema === "sistem" ? (geceMi(simdi(), temaKonum[0], temaKonum[1]) ? "koyu" : "acik") : ayar.tema);
const renk = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
let haritaStil = etkinTema();
document.documentElement.dataset.tema = haritaStil;
function temaUygula() {
  document.documentElement.dataset.tema = etkinTema();
  if (harita && haritaStil !== etkinTema()) { haritaStil = etkinTema(); harita.setStyle(STIL); }
}

// iOS 26 ana ekran uygulamasında 100dvh/fixed kısa kalabilir (WebKit 316008): yükseklik gerçek innerHeight ile yazılır.
// iOS ana ekran uygulamasında innerHeight ekrandan ~49 pt kısa kalıyor (Berat 2026-12-14, alt gri bant 2. kez). Tam ekran kabukta gerçek yükseklik
// ekranın kendisi (yalnız ≤80 pt açık kapatılır; büyük fark = klavye/iPad pencere, innerHeight kalır): dikeyde screen.height, yatayda screen.width (iOS screen.* dönmez). Hangisi büyükse o (klavye açılışında küçülme yok).
if (navigator.standalone) { const yh = () => { const dikey = innerHeight >= innerWidth, ekran = dikey ? Math.max(screen.height, screen.width) : Math.min(screen.height, screen.width); const fark = ekran - innerHeight; document.documentElement.style.setProperty("--app-h", (fark > 0 && fark <= 80 ? ekran : innerHeight) + "px"); }; yh(); addEventListener("resize", yh); addEventListener("orientationchange", () => setTimeout(yh, 300)); }
// --- Harita (MapLibre GL JS + OpenFreeMap, anahtarsız) ---
let rota = GERCEK ? null : ORNEK_ROTALAR[0], liste = [], surus = null, varildi = false, toplamM = 0;
const harita = new maplibregl.Map({ container: "harita", style: STIL, center: [29.017, 41.033], zoom: 13.5, attributionControl: false });
// Atıf (OSM lisansı): sol altta küçük soluk metin; dokununca tam atıf açılır/kapanır.
izleme.gorunum = () => ({ z: harita.getZoom(), pitch: harita.getPitch(), bearing: harita.getBearing() });
izleme.trafik = () => !!harita.getLayer("trafik") && !!harita.getSource("trafik"); // test: trafik katmanı var mı
izleme.katmanlar = () => harita.getStyle().layers.map((l) => l.id); // test: katman sırası (rota POI altında)
izleme.rotaOpaklik = () => ["rota", "rota-kenar"].map((id) => harita.getPaintProperty(id, "line-opacity")); // test: varışta 0,25
izleme.katman = (id) => harita.getLayoutProperty(id, "visibility") ?? "visible"; // test: çizgi katmanı görünürlüğü // test: açılış görünümü (konum içermez)
function rotaYaz(nokta) { izleme.rotaIlk = nokta?.[0] ?? null; const v = cizgiVeri(nokta); izleme.rotaOge = v.features.length; harita.getSource("rota")?.setData(v); }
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
  const ekle = (l) => harita.addLayer(l, harita.getLayer(poi.ROTA_ALTI) ? poi.ROTA_ALTI : undefined); // çizgiler POI sembollerinin altında
  const cizgi = { "line-cap": "round", "line-join": "round" };
  harita.addSource("alt", { type: "geojson", data: cokCizgiVeri(liste.filter((r) => r !== rota).map((r) => r.nokta)) });
  harita.addSource("rota", { type: "geojson", data: cizgiVeri(rota?.nokta) });
  noktaResmi("yaya-nokta", 4, renk("--p-rota"), renk("--puck-kenar"), 2); noktaResmi("alt-nokta", 3.5, renk("--p-gri-rota"), renk("--p-gri-kenar"), 2);
  const boyut = ["interpolate", ["linear"], ["zoom"], 14, 0.7, 17, 1, 19, 1.25];
  const sembol = { "symbol-placement": "line", "symbol-spacing": 13, "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-pitch-alignment": "map", "icon-rotation-alignment": "map", "icon-size": boyut };
  const sol = { "line-opacity-transition": { duration: 200 } };
  ekle({ id: "alt-kenar", type: "line", source: "alt", layout: cizgi, paint: { "line-color": renk("--p-gri-kenar"), "line-width": genis(11), ...sol } });
  ekle({ id: "alt", type: "line", source: "alt", layout: cizgi, paint: { "line-color": renk("--p-gri-rota"), "line-width": genis(5.5), ...sol } });
  ekle({ id: "alt-nokta", type: "symbol", source: "alt", layout: { ...sembol, "icon-image": "alt-nokta" }, paint: { "icon-opacity-transition": { duration: 200 } } });
  ekle({ id: "rota-hale", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota-golge"), "line-width": genis(22), "line-opacity": 0.35, "line-blur": 8 } });
  ekle({ id: "rota-kenar", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota-kenar"), "line-width": genis(16) } });
  ekle({ id: "rota", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota"), "line-width": genis(10) } });
  ekle({ id: "rota-orta", type: "line", source: "rota", layout: { "line-cap": "butt", "line-join": "round" }, paint: { "line-color": renk("--puck-kenar"), "line-width": 1.6, "line-dasharray": [3, 3] } });
  ekle({ id: "rota-serit", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota"), "line-width": 6, "line-opacity": 0.18 } });
  ekle({ id: "rota-nokta", type: "symbol", source: "rota", layout: { ...sembol, "icon-image": "yaya-nokta" } });
  harita.addSource("dogruluk", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  ekle({ id: "dogruluk", type: "circle", source: "dogruluk", paint: { "circle-color": renk("--p-vurgu"), "circle-opacity": 0, "circle-stroke-color": renk("--p-vurgu"), "circle-stroke-width": 1, "circle-stroke-opacity": 0, "circle-opacity-transition": { duration: 300 }, "circle-stroke-opacity-transition": { duration: 300 }, "circle-pitch-alignment": "map", "circle-radius": 0 } });
  harita.addSource("ara-cember", { type: "geojson", data: { type: "FeatureCollection", features: [] } }); // kategori haritası: 'yakında yok' yarıçap çemberi
  ekle({ id: "ara-cember-dolgu", type: "fill", source: "ara-cember", paint: { "fill-color": renk("--p-vurgu"), "fill-opacity": 0.08 } });
  ekle({ id: "ara-cember-cizgi", type: "line", source: "ara-cember", paint: { "line-color": renk("--p-yazi"), "line-width": 2, "line-dasharray": [2, 2], "line-opacity": 0.6 } });
  yuruyusCizgisi(); trafikKur();
  izleme.rotaCizildi = true; izleme.rotaOge = rota ? 1 : 0; dogrulukCiz();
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
let sahneMerkez = null;
let poiEngel = null, stilSayac = 0;
harita.on("style.load", async () => {
  const n = ++stilSayac; sahneUygula(harita, haritaStil === "koyu", ayar.bina3b); sahneMerkez = null; poiEngel = null;
  try { await poi.kur(harita, { taslak: "A", glif: await poi.glifOku(), surus: true }); } catch (e) { izleme.poiHata = String(e); } // POI düşse de rota çizilir
  if (n !== stilSayac) return; // tema/stil bu arada yeniden yüklendi: yenisi kuracak
  katmanlar();
  try { poiEngel = poi.engelKur(harita, { rotaKaynak: "rota" }); if (puckSon) poiEngel.puck(puckSon); } catch (e) { izleme.poiHata = String(e); }
  if (!$("varis").hidden) rotaSoluk(true);
});
harita.on("load", () => { izleme.haritaHazir = true; sigdir(); parkCiz(); });
// Ağaç/pencere verisi yalnız z>=15'te ve kadraj ~150 m kayınca üretilir (performans).
harita.on("idle", () => {
  if (harita.getZoom() < SAHNE_MIN_ZOOM || !ayar.bina3b) return;
  const c = harita.getCenter();
  if (sahneMerkez && Math.abs(c.lat - sahneMerkez.lat) < 0.0015 && Math.abs(c.lng - sahneMerkez.lng) < 0.0015) return;
  try { sahneUret(harita, haritaStil === "koyu"); sahneMerkez = c; } catch { /* kaynak karoları hazır değil: sonraki idle'da denenir */ }
});
function sigdir(sure = 0) {
  if (!rota) return;
  const b = new maplibregl.LngLatBounds(); (mod === "rotalar" && liste.length ? liste : [rota]).forEach((r) => r.nokta.forEach(([la, lo]) => b.extend([lo, la]))); // seçim ekranında alternatifler de kadrajda
  if (!sure) { harita.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); // takip kamerasının üst payı genel bakışa taşınmasın
    const pp = $("rotaPaneli").hidden ? 0 : $("rotaPaneli").offsetHeight + 24; // 3 satırlı alt sayfa kadrajı örtmesin
    harita.fitBounds(b, { padding: { top: 120, bottom: Math.max(320, pp + 24), left: 40, right: 40 }, bearing: 0, pitch: 0, duration: 0 }); return; }
  const pb = takipPadding().bottom; // sürüşte genel bakış (MOTION §3)
  harita.fitBounds(b, { padding: { top: 120, bottom: pb + 24, left: 48, right: 48 }, bearing: 0, pitch: 0, duration: sureAz(sure), easing: INOUT });
}
/** Mod çizgi dili (DETAY): araç hale+kenar+dolgu · yürüyüş rehber şerit + halkalı nokta · bisiklet şeritli yol; alternatifler gri. */
function yuruyusCizgisi() {
  if (!harita.getLayer("rota")) return;
  const m = aktifMod, y = m === "pedestrian", b = m === "bicycle", g = (acik) => (acik ? "visible" : "none");
  const gorun = { "rota-hale": !y && !b, "rota-kenar": !y, "rota": !y, "rota-orta": b, "rota-serit": y, "rota-nokta": y, "alt-kenar": !y, "alt": !y, "alt-nokta": y };
  for (const [id, a] of Object.entries(gorun)) harita.setLayoutProperty(id, "visibility", g(a));
  harita.setPaintProperty("rota-kenar", "line-width", genis(b ? 12 : 16));
  harita.setPaintProperty("rota", "line-width", genis(b ? 8 : 10));
}
// Varışta kalan rota soluklaşır (0,25); yeni sürüşte ve Bitir'de geri gelir.
const rotaSoluk = (s) => ["rota", "rota-kenar"].forEach((id) => harita.getLayer(id) && harita.setPaintProperty(id, "line-opacity", s ? 0.25 : 1));
const altOpaklik = (o) => { harita.getLayer("alt") && [["alt-kenar", "line-opacity"], ["alt", "line-opacity"], ["alt-nokta", "icon-opacity"]].forEach(([id, p]) => harita.setPaintProperty(id, p, o)); };

// --- Rota seçimi: süre balonları (haritada), alt sayfa ---
let balonlar = [], rotaMod = aktifMod; // rotaMod: ekrandaki rotanın hesaplandığı mod (mod sekmesiyle eşleşmeli)
const sureYazi = (s) => { const dk = Math.max(1, Math.round(s / 60)); return dk >= 60 ? `${Math.floor(dk / 60)} sa ${dk % 60} dk` : `${dk} dk`; };
const kmYazi = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(m)} m`);
const saatYazi = (ms) => new Date(ms).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
const ARAC_SIMGE = '<svg width="22" height="18" viewBox="0 0 24 20" class="ic"><path d="M3 12 5 6.5A2 2 0 0 1 6.9 5h10.2a2 2 0 0 1 1.9 1.5L21 12v4a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-11v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 12h18"/></svg>';
const BALON_ADAY = [0.5, 0.3, 0.7, 0.2, 0.8, 0.4, 0.6, 0.1, 0.9]; // ana 0,5'ten, alternatifler kendi sırasıyla kayar
// Balonlar üst üste binmez: ana önce yerleşir, her alternatif rotası boyunca çakışmayan ilk adaya kayar; hiçbiri uymazsa gizlenir.
function balonlariYerlestir() {
  const dolu = [];
  [...balonlar].sort((x, y) => (y.ana ? 1 : 0) - (x.ana ? 1 : 0)).forEach((o, i) => {
    const w = o.b.offsetWidth + 8, h = o.b.offsetHeight + 16; // ok ucu + marj
    const adaylar = o.ana ? [0.5, ...BALON_ADAY] : [BALON_ADAY[(i % 3) + 1], ...BALON_ADAY];
    for (const f of adaylar) {
      const p = rotadaKes(o.r.nokta, uzunluk(o.r.nokta) * f).nokta, xy = harita.project([p[1], p[0]]);
      const k = { x1: xy.x - w / 2, x2: xy.x + w / 2, y1: xy.y - 8 - h, y2: xy.y };
      if (dolu.some((d) => k.x1 < d.x2 && d.x1 < k.x2 && k.y1 < d.y2 && d.y1 < k.y2)) continue;
      dolu.push(k); o.m.setLngLat([p[1], p[0]]); o.sarmal.hidden = false; return;
    }
    o.sarmal.hidden = true;
  });
}
function balonlariYenile() {
  balonlar.forEach((o) => o.m.remove()); balonlar = [];
  if (mod !== "rotalar" || !liste.length) return;
  liste.forEach((r) => {
    const ana = r === rota;
    const sarmal = document.createElement("div"), b = document.createElement("button");
    b.className = `balon${ana ? " ana" : ""}`; b.role = "radio"; b.setAttribute("aria-checked", String(ana)); b.dataset.ad = r.ad;
    b.innerHTML = `<div class="s tab">${ana ? ARAC_SIMGE : ""}<span></span></div><div class="k tab"></div>`;
    b.querySelector("span").textContent = sureYazi(r.sureS); b.lastChild.textContent = kmYazi(r.mesafeM);
    b.setAttribute("aria-label", `${sureYazi(r.sureS)}, ${kmYazi(r.mesafeM)}${ana ? ", seçili rota" : ", rotayı seç"}`);
    b.onclick = () => rotaSec(r);
    sarmal.append(b); sarmal.style.zIndex = ana ? "2" : "1";
    const p = rotadaKes(r.nokta, uzunluk(r.nokta) * 0.5).nokta;
    balonlar.push({ r, ana, b, sarmal, m: new maplibregl.Marker({ element: sarmal, anchor: "bottom", offset: [0, -8] }).setLngLat([p[1], p[0]]).addTo(harita) });
  });
  balonlariYerlestir();
}
harita.on("moveend", () => { if (balonlar.length) balonlariYerlestir(); });
const MOD_AD = { car: "araç", pedestrian: "yürüyüş", bicycle: "bisiklet" };
const CIP = { hizli: '<span class="ce hizli">En hızlı</span>', kisa: '<span class="ce kisa">Daha kısa</span>',
  ucretli: '<span class="ce ucretli"><svg class="ic" width="14" height="14" viewBox="0 0 24 24" style="stroke-width:2.6"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 10h5"/></svg>Ücretli yol</span>',
  feribot: '<span class="ce feribot"><svg class="ic" width="14" height="14" viewBox="0 0 24 24" style="stroke-width:2.6"><path d="M3 15c3 0 3-2.5 6-2.5s3 2.5 6 2.5 3-2.5 6-2.5M3 20c3 0 3-2.5 6-2.5s3 2.5 6 2.5 3-2.5 6-2.5M8 11V5h8v6"/></svg>Feribot</span>' };
/** Alt sayfa: en çok 3 rota satırı (süre, varış, km, fark, çipler, yol). Tek rota = tek satır, sahte alternatif yok. Seçim: aria-checked (rotaPaneliYaz). */
function satirlariKur() {
  const k = $("rListe"); k.classList.remove("yuk"); k.removeAttribute("aria-busy");
  k.replaceChildren(...rotaSatirlari(liste).map((s, i) => {
    const b = document.createElement("button"), varis = "Varış " + saatYazi(Date.now() + s.sureS * 1000), fark = farkMetni(s.farkDk);
    b.className = "satir"; b.role = "radio"; b.dataset.rota = i;
    b.innerHTML = '<span class="s1"><b class="tab"></b><span class="tab"></span></span><span class="s2"><span class="km tab"></span><span class="etiketler"></span></span><span class="s3"></span>';
    b.querySelector("b").textContent = sureYazi(s.sureS); b.querySelector(".s1 span").textContent = varis;
    b.querySelector(".km").textContent = kmYazi(s.mesafeM) + (fark ? " · " + fark : ""); b.querySelector(".etiketler").innerHTML = s.cipler.map((c) => CIP[c]).join("");
    b.querySelector(".s3").textContent = s.yol; b.title = s.yol;
    b.setAttribute("aria-label", [sureYazi(s.sureS), kmYazi(s.mesafeM), varis, fark, ...s.cipler.map((c) => ({ hizli: "en hızlı", kisa: "daha kısa", ucretli: "ücretli yol", feribot: "feribot" })[c]), s.yol].filter(Boolean).join(", "));
    return b;
  }));
}
$("rListe").onclick = (ev) => { const b = ev.target.closest(".satir"); if (b && liste[+b.dataset.rota]) rotaSec(liste[+b.dataset.rota]); };
function rotaPaneliYaz() {
  document.querySelectorAll("#mod button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mod === aktifMod)));
  document.querySelectorAll("#rListe .satir").forEach((b) => b.setAttribute("aria-checked", String(liste[+b.dataset.rota] === rota)));
}
function rotaSec(r) {
  rota = r; surus = null; varildi = false; sinirKum = null;
  rotaYaz(rota.nokta); altYaz(); altOpaklik(1); balonlariYenile(); rotaPaneliYaz();
}
function rotalariGoster(l, ad) {
  liste = l.slice(0, 3); rotaMod = aktifMod; mod = "rotalar"; sayfa = null; $("hedefAd").textContent = ad || hedef?.ad || "";
  rDurum(""); satirlariKur(); rotaSec(liste[0]); ekranGoster();
}
const durumKutu = $("durum"); let durumZ = null;
function durum(t, kalici) {
  clearTimeout(durumZ); durumKutu.textContent = t || ""; durumKutu.hidden = !t;
  if (t && !kalici) durumZ = setTimeout(() => { durumKutu.hidden = true; }, 6000);
}
$("geri").onclick = () => { istekNo++; rDurum(""); mod = "acilis"; rota = null; liste = []; hedef = null; rotaYaz(null); altYaz(); $("ara").value = ""; ekranGoster(); };
document.querySelectorAll("#mod button").forEach((b) => { b.onclick = () => { if (b.disabled || b.dataset.mod === aktifMod) return; aktifMod = b.dataset.mod; yuruyusCizgisi(); if (hedef) hedefSec(hedef, true); else rotaPaneliYaz(); }; });
if (!GERCEK) document.querySelectorAll("#mod button:not([data-mod=car])").forEach((b) => { b.disabled = true; b.title = "Örnek modda yalnız araç rotası var"; });

// --- Araç (Cloudflare Worker): arama + rota. Anahtar PWA'da YOK; yanıt/konum diske yazılmaz, yalnız oturum belleği ---
async function aracGet(yol, sorgu) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sorgu)) (Array.isArray(v) ? v : [v]).forEach((x) => q.append(k, x));
  const r = await fetch(`${ARAC_URL}${yol}?${q}`, { cache: "no-store" });
  if (!r.ok) { const h = new Error((await r.json().catch(() => ({}))).hata || "Harita hizmetine ulaşılamadı."); h.durum = r.status; throw h; }
  return r.json();
}
let hedef = null, yenidenBekliyor = false, sonYenidenMs = -1e9; // arama: araekran.js (oturum belleği orada)
function konumAl() {
  const k = param.get("konum"); // test/geliştirme: ?konum=lat,lon
  if (k) return Promise.resolve(k.split(",").map(Number));
  return new Promise((ok, red) => {
    if (!("geolocation" in navigator)) return red(new Error("Bu cihazda konum yok."));
    navigator.geolocation.getCurrentPosition((p) => { temaKonum = [p.coords.latitude, p.coords.longitude]; dogrulukYaz(p.coords.latitude, p.coords.longitude, p.coords.accuracy); ok([p.coords.latitude, p.coords.longitude]); }, () => red(new Error("Konum izni gerekli: başlangıç noktası bilinmiyor.")), { enableHighAccuracy: true, timeout: 10000 });
  });
}
/** Ayarlardaki rota seçenekleri Worker parametrelerine: ücretli yol/feribot kaçınma yalnız araç modunda (yaya/bisiklette TomTom desteklemez). */
const rotaSorgu = (bas, h) => ({ loc: `${bas[0].toFixed(5)},${bas[1].toFixed(5)}:${h.lat.toFixed(5)},${h.lon.toFixed(5)}`, maxAlternatives: ayar.alt - 1, travelMode: aktifMod,
  ...(aktifMod === "car" && (ayar.ucretli || ayar.feribot) ? { avoid: [ayar.ucretli && "tollRoads", ayar.feribot && "ferries"].filter(Boolean) } : {}) });
const rotaIste = async (bas, h) => rotalariCoz(await aracGet("/route", rotaSorgu(bas, h)));
let istekNo = 0;
/** Hata dili: ekranda başka modun rotası varsa o kalır ve sekme ona döner (yalnız not); hiç rota yoksa kalıcı durum + Tekrar dene. */
const rDurum = (baslik, tekrar) => { $("rDurum").hidden = !baslik; $("rDurumB").textContent = baslik || ""; $("rTekrar").hidden = !tekrar; };
function rotaHata(err) {
  durum(""); const k = $("rListe"); k.classList.remove("yuk"); k.removeAttribute("aria-busy");
  const yok = err.durum === 502 || err.durum === 404 || /bulunamadı/.test(err.message), denenen = aktifMod;
  if (denenen !== rotaMod && liste.length) { aktifMod = rotaMod; yuruyusCizgisi(); rotaPaneliYaz(); $("basla").disabled = false; rDurum(yok ? `Bu yol için ${MOD_AD[denenen]} rotası bulunamadı` : "Rota alınamadı", false); return; }
  rota = null; liste = []; rotaYaz(null); altYaz(); balonlariYenile(); satirlariKur(); rotaPaneliYaz(); $("basla").disabled = true;
  rDurum(yok && denenen !== "car" ? `Bu yol için ${MOD_AD[denenen]} rotası bulunamadı` : "Rota alınamadı", true);
}
$("rTekrar").onclick = () => { if (hedef) hedefSec(hedef, true); };
async function hedefSec(h, modDegisti) {
  const no = ++istekNo; $("ara").value = h.ad; hedef = h; rDurum(""); durum("Rota hesaplanıyor…", true); $("basla").disabled = true;
  $("rListe").classList.add("yuk"); $("rListe").setAttribute("aria-busy", "true"); // eski satırlar yeni mod etiketiyle karışmasın: soluk + dokunulmaz
  if (!modDegisti) { liste = []; satirlariKur(); $("rListe").classList.add("yuk"); mod = "rotalar"; sayfa = null; $("hedefAd").textContent = h.ad; ekranGoster(); }
  try {
    const l = await rotaIste(await konumAl(), h);
    if (no !== istekNo) return; // daha yeni istek var: eski yanıt ekrana yazılmaz (mod/rota uyuşmazlığı)
    rotalariGoster(l, h.ad); sigdir(); $("basla").disabled = false; durum("");
    if (!modDegisti && !h.park) { yerler.son = sonEkle(yerler.son, h, Date.now()); yaz(ls, "sapak.son", yerler.son); }
  } catch (err) { if (no === istekNo) rotaHata(err); }
}

// --- Tam ekran arama (araekran.js): konum yalnız izin zaten verilmişse sessizce alınır ---
const konumSessiz = () => (param.get("konum") ? konumAl() : (navigator.permissions?.query({ name: "geolocation" }) ?? Promise.reject()).then((p) => (p.state === "granted" ? konumAl() : null))).catch(() => null);
const arama = aramaKur({ $, harita, maplibregl, yerler, aracGet, konumAl, konumSessiz, puck: puckYaz, yerSec: (y) => hedefSec(y), sakla: (k) => yaz(ls, `sapak.${k}`, yerler[k]), ekranYenile: () => ekranGoster() });

izleme.cember = () => arama.cember();
izleme.boya = (id, ozellik) => harita.getPaintProperty(id, ozellik); // duman: tema boyası okuma

// --- Ses ---
const ses = new Ses(ayrintiDuzeyi(ayar)); ses.hiz = ayar.hiz; ses.duzey = ayar.duzey / 100; ses.acik = ayar.ses !== "kapali";
// Nöral ses (Ayarlar › Ses): ilk kullanımda indirilir, sonra çevrimdışı; ölçülen hız > 0,8x ise cihaz sesine düşer.
ses.tur = ayar.sesTur; ses.sesAd = ayar.sesAd; bilgi.noral = { durum: "yok", yuzde: 0, mb: TOPLAM_MB, rtf: null };
ses.onDurum = () => { bilgi.noral = { ...bilgi.noral, durum: "yavas", rtf: ses.noral?.rtf }; sayfaCiz(); };
async function noralYukle() {
  if (ses.noral?.hazir) return; bilgi.noral.durum = "yukleniyor"; sayfaCiz();
  try { const n = ses.noral || new Noral(); await n.hazirla(); ses.noral = n; bilgi.noral.durum = "hazir"; } catch { bilgi.noral.durum = "hata"; }
  sayfaCiz();
}
async function noralKur() {
  if (navigator.connection?.type === "cellular" && !confirm(`Doğal ses yaklaşık ${TOPLAM_MB} MB indirir. Mobil veri kullanılsın mı?`)) return;
  bilgi.noral = { ...bilgi.noral, durum: "iniyor", yuzde: 0 }; sayfaCiz(); ses.kilitAc();
  try { await noralIndir((y) => { bilgi.noral.yuzde = y; if (sayfa === "ayarlar") sayfaCiz(); }); } catch { bilgi.noral.durum = "hata"; sayfaCiz(); return; }
  await noralYukle();
}
if (ayar.sesTur === "noral") noralKurulu().then((k) => k && noralYukle());
const sesListe = () => sesleriSirala(globalThis.speechSynthesis?.getVoices?.() || []).map((v) => ({ uri: v.voiceURI, ad: v.name + (v.localService ? "" : " (ağ)") }));
if (globalThis.speechSynthesis) speechSynthesis.onvoiceschanged = () => sayfaCiz();
const sesTusYaz = () => $("sesTus").setAttribute("aria-pressed", String(ayar.ses !== "kapali"));
sesTusYaz();
$("sesTus").onclick = () => { ayar.ses = ayar.ses === "kapali" ? "ac" : "kapali"; ayarUygula("ses"); };

// --- Sürüş: core SurusIzleyici (Android Ekranlar.kt akışının aynası) ---
function surusKur() {
  const sonra = rota.manevralar.slice(1);
  surus = new core.harita.core.PwaSurus(new Float64Array(rota.nokta.flat()), new Int32Array(sonra.map((x) => x.mesafeM)), sonra.map((x) => x.tur));
  varildi = false; varisSoylendi = false; hizRef = null; hizSon = NaN; surusT0 = Date.now(); toplamM = uzunluk(rota.nokta);
}
/** Sürüş başı özet: süre + varış saati (cihaz saati). Ayrıntı "Yalnız uyarılar" ise core susturur. */
function baslangicOzeti() {
  const v = new Date(Date.now() + rota.sureS * 1000);
  const t = ses.ozet(rota.sureS, v.getHours(), v.getMinutes(), rota.gecikmeS, performance.now());
  if (t) izleme.anonslar.push(t);
}
/** Rotadan çıkış (yalnız gerçek mod): anons + aynı hedefe yeni rota; 15 sn'de en çok bir deneme. */
async function yenidenRota(lat, lon, tMs) {
  yenidenBekliyor = true; sonYenidenMs = tMs;
  const t = ses.yenidenRota(tMs); if (t) izleme.anonslar.push(t);
  try {
    rota = (await rotaIste([lat, lon], hedef))[0];
    rotaYaz(rota.nokta); surusKur(); izleme.yenidenSayisi = (izleme.yenidenSayisi ?? 0) + 1;
  } catch (err) { durum(err.message); } finally { yenidenBekliyor = false; }
}
// --- Sürüş kamerası (MOTION.md): Başla geçişi moda göre; kilit geçiş bitene dek takibi bekletir; takip her adımda zoom+pitch+bearing+padding verir ---
const LIN = (t) => t, INOUT = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const sureAz = (ms) => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms);
const BASLA = { car: { zoom: 17, pitch: 58, sure: 1200 }, bicycle: { zoom: 17.5, pitch: 45, sure: 1000 }, pedestrian: { zoom: 18, pitch: 35, sure: 900 } };
const GOLGE_MIN_HIZ = 1.5; // m/s: altında GPS yönü güvenilmez, son yön korunur
let sonKonum = null, takipZ = null, kamKilit = false, kilitZ = null, sonYon = null, gpsYon = NaN, sonHiz = 0, sonAralik = 1000, kademe = 0, yakinSon = false;
function kamKilitle(ms) {
  kamKilit = true; clearTimeout(kilitZ);
  const ac = () => { kamKilit = false; clearTimeout(kilitZ); };
  harita.once("moveend", ac); kilitZ = setTimeout(ac, Math.max(1500, ms + 300));
}
// Konum işareti alt üçte birde: padding = { üst H−Pb−160, alt Pb } → işaret y = H−Pb−80 (Pb: sürüş alt çubuğu + güvenli alan, ölçülür).
function takipPadding() {
  const r = $("surusCubuk").getBoundingClientRect(), pb = r.height ? Math.min(innerHeight * 0.4, Math.max(0, innerHeight - r.top)) : 200;
  return { top: Math.max(0, Math.round(innerHeight - pb - 160)), bottom: Math.round(pb), left: 0, right: 0 };
}
/** Gidiş yönü: GPS heading (hareketliyken) → yoksa rota yönü (ilk 30 m yedeği); durağanken son yön; 3° altı değişim yok sayılır. Asla 0'a düşmez. */
function yonGuncelle(ilerM) {
  const hareket = !(sonHiz < GOLGE_MIN_HIZ);
  if (hareket || sonYon == null) {
    const y = (Number.isFinite(gpsYon) && hareket ? gpsYon : rotaYonu(rota.nokta, ilerM) + 360) % 360;
    if (sonYon == null || Math.abs(aciFark(sonYon, y)) >= 3) sonYon = y;
  }
  izleme.hedefYon = sonYon;
}
function takipGorunum(manM) {
  if (aktifMod !== "car") { const g = BASLA[aktifMod] ?? BASLA.pedestrian; return { zoom: g.zoom, pitch: g.pitch, yakin: false }; }
  kademe = zoomKademe(Number.isFinite(sonHiz) ? sonHiz * 3.6 : 0, kademe);
  const yakin = Number.isFinite(manM) && manM <= 150; // manevraya ≤150 m: zoom +0,5, pitch 50
  return { zoom: ZOOM_KADEME[kademe] + (yakin ? 0.5 : 0), pitch: yakin ? 50 : 58, yakin };
}
/** Takip: her çağrıda center+zoom+pitch+bearing+padding; süre = min(1000, fix aralığı) doğrusal; kademe/manevra değişince 1500/800 ms INOUT; ozel = Odakla (800 INOUT). */
function kameraTakip(manM = NaN, ozel = null) {
  const onceki = kademe, g = takipGorunum(manM), kademeDegisti = kademe !== onceki, yakinDegisti = g.yakin !== yakinSon; yakinSon = g.yakin;
  const sure = ozel ?? (yakinDegisti ? { ms: 800, e: INOUT } : kademeDegisti ? { ms: 1500, e: INOUT } : { ms: Math.min(1000, Math.max(100, sonAralik)), e: LIN });
  harita.easeTo({ center: [sonKonum[1], sonKonum[0]], zoom: g.zoom, pitch: g.pitch, bearing: sonYon ?? harita.getBearing(), padding: takipPadding(), duration: sureAz(sure.ms), easing: sure.e });
}
// Konum işareti (K): yön yokken disk, araçta 54 px ok (bisiklet %85), yürüyüşte koni. HTML marker: dik durur (viewport), yön harita döndükçe doğru kalır (rotation map'e göre).
const PUCK_SVG = {
  disk: '<svg width="30" height="30" viewBox="-15 -15 30 30"><circle r="11" fill="var(--p-vurgu)" stroke="var(--puck-kenar)" stroke-width="3.5"/></svg>',
  arac: (px) => `<svg width="${Math.round((80 * px) / 54)}" height="${Math.round((80 * px) / 54)}" viewBox="-40 -40 80 80"><defs><filter id="pk-parla" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter><radialGradient id="pk-ton" cx=".38" cy=".3" r=".8" fx=".32" fy=".24"><stop offset="0" style="stop-color:var(--p-vurgu-ac)"/><stop offset=".55" style="stop-color:var(--p-vurgu)"/><stop offset="1" style="stop-color:var(--p-vurgu-koyu)"/></radialGradient></defs><circle r="30" fill="var(--p-vurgu)" opacity=".5" filter="url(#pk-parla)"/><circle r="27" fill="url(#pk-ton)" stroke="var(--puck-kenar)" stroke-width="3"/><path d="M0 -14 L12 12 L0 6 L-12 12Z" fill="var(--p-vurgu-uzeri)" stroke="var(--p-vurgu-uzeri)" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  yaya: '<svg width="120" height="120" viewBox="-60 -60 120 120"><defs><radialGradient id="pk-koni" cx="0" cy="0" r="56" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color:var(--p-vurgu);stop-opacity:.55"/><stop offset=".7" style="stop-color:var(--p-vurgu);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--p-vurgu);stop-opacity:.06"/></radialGradient></defs><path d="M0 0 L-28 -48.5 A56 56 0 0 1 28 -48.5Z" fill="url(#pk-koni)" stroke="var(--p-vurgu)" stroke-opacity=".55" stroke-width="1.5" stroke-linejoin="round"/><circle r="11" fill="var(--p-vurgu)" stroke="var(--puck-kenar)" stroke-width="3.5"/></svg>',
};
let puck = null, puckTip = null, puckRot = 0, puckSon = null;
function puckYaz(k, rot = 0) {
  const tip = mod === "surus" && surus ? (aktifMod === "pedestrian" ? "yaya" : "arac") : "disk", px = tip === "arac" && aktifMod === "bicycle" ? 46 : 54;
  if (!puck) { const el = document.createElement("div"); el.className = "puck"; puck = new maplibregl.Marker({ element: el, rotationAlignment: "map", pitchAlignment: "viewport" }).setLngLat([k[1], k[0]]).addTo(harita); }
  const anahtar = tip + px;
  if (puckTip !== anahtar) { puck.getElement().innerHTML = typeof PUCK_SVG[tip] === "function" ? PUCK_SVG[tip](px) : PUCK_SVG[tip]; puckTip = anahtar; puckPx = tip === "arac" ? px : 0; }
  puckRot = tip === "disk" ? 0 : rot; puck.setLngLat([k[1], k[0]]).setRotation(puckRot); puckSon = [k[1], k[0]]; poiEngel?.puck(puckSon); // görünmez engel: POI puck kutusuna girmez
  izleme.puckKonum = k;
}
let puckPx = 0;
izleme.puck = () => ({ tip: puckTip?.replace(/\d+$/, ""), rot: puckRot, px: puckPx });
// Kullanıcı haritayı kaydırır/yakınlaştırır/döndürürse takip kapanır, "Odakla" çıkar; programatik kamera (originalEvent yok) sayılmaz.
// Ayarlardaki "Takibe otomatik dönüş" süresi dolunca takip kendiliğinden açılır (0 = kapalı).
function takipDegistir(acik) {
  izleme.takip = acik; $("odakla").hidden = acik || !surus;
  clearTimeout(takipZ);
  if (!acik && ayar.takipS > 0) takipZ = setTimeout(() => { if (surus && !izleme.takip) { odakla(); } }, ayar.takipS * 1000);
}
["dragstart", "zoomstart", "rotatestart", "pitchstart"].forEach((o) => harita.on(o, (ev) => { if (surus && kullaniciJesti(ev)) takipDegistir(false); }));
function odakla() { takipDegistir(true); if (sonKonum) { kamKilitle(800); kameraTakip(NaN, { ms: 800, e: INOUT }); } }
$("odakla").onclick = odakla;
$("genel").onclick = () => { takipDegistir(false); sigdir(800); };
const MAN_OK = {
  sag: '<path d="M7 21v-8a4 4 0 0 1 4-4h9"/><path d="m15.5 4.5 4.5 4.5-4.5 4.5"/>', sol: '<path d="M17 21v-8a4 4 0 0 0-4-4H4"/><path d="M8.5 4.5 4 9l4.5 4.5"/>',
  duz: '<path d="M12 21V4"/><path d="M6 10l6-6 6 6"/>', varis: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
};
const SERIT_OK = { duz: '<path d="M8 18V4M3.5 8.5 8 4l4.5 4.5"/>', sag: '<path d="M5 18v-7a4 4 0 0 1 4-4h4M10 4l3 3-3 3"/>', sol: '<path d="M11 18v-7a4 4 0 0 0-4-4H3M6 4 3 7l3 3"/>' };
const seritYonu = (y) => (/LEFT/.test(y) ? "sol" : /RIGHT/.test(y) ? "sag" : "duz");
function seritYaz(man) {
  const s = (man?.seritler ?? []).slice(0, 6);
  $("serit").hidden = s.length < 2;
  $("serit").replaceChildren(...s.map((x) => { const sp = document.createElement("span"); if (x.izlenen) sp.className = "on";
    sp.innerHTML = `<svg class="ic" width="16" height="20" viewBox="0 0 16 20">${SERIT_OK[seritYonu(x.izlenen || x.yonler?.[0] || "")]}</svg>`; return sp; }));
}
function goster(a) {
  izleme.ani = { ilerlemeM: a.ilerlemeM, manevraIdx: a.manevraIdx, manevraKalanM: a.manevraKalanM, vardi: a.vardi, sapti: a.sapti };
  const m = rota.manevralar;
  const idx = a.manevraIdx < 0 ? Math.max(0, m.length - 2) : a.manevraIdx;
  const man = m[1 + idx];
  const kalan = Number.isFinite(a.manevraKalanM) ? Math.trunc(a.manevraKalanM) : man?.mesafeM ?? 0;
  if (man) {
    $("manevra").hidden = false; $("manevraOk").innerHTML = `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${MAN_OK[man.tur] || MAN_OK.duz}</svg>`;
    $("manevraMesafe").textContent = kmYazi(kalan); $("manevraMetin").textContent = manevraMetni(man); seritYaz(man);
  }
  if (!sinirKum) sinirKum = kumulatif(rota.nokta, mesafe);
  rozetYaz(gecerliSinir(rota.sinirlar, noktaIndeksi(sinirKum, a.ilerlemeM)), izleme.hizKmh ?? NaN);
  const k = rotadaKes(rota.nokta, a.ilerlemeM); // geçilmiş rota kırpılır (Android G-logo-sapak)
  rotaYaz(k.kalan);
  sonKonum = k.nokta; yonGuncelle(a.ilerlemeM); puckYaz(k.nokta, sonYon);
  if (izleme.takip && !kamKilit) kameraTakip(a.manevraKalanM); // kilitliyken yalnız işaret güncellenir
  // Kalan süre/varış: kalan mesafenin toplama oranıyla rota süresinden türetilir (ayrı süre kaynağı yok).
  const oran = toplamM > 0 ? Math.min(1, Math.max(0, a.kalanRotaM / toplamM)) : 1, kalanS = rota.sureS * oran;
  $("kSure").textContent = sureYazi(kalanS); $("kKm").textContent = kmYazi(a.kalanRotaM); $("kVaris").textContent = `Varış ${saatYazi(Date.now() + kalanS * 1000)}`;
  const yuzde = toplamM > 0 ? Math.min(100, Math.max(0, (a.ilerlemeM / toplamM) * 100)) : 0;
  $("ilerI").style.width = `${yuzde}%`; $("ilerOk").style.left = `${yuzde}%`; $("ilerleme").setAttribute("aria-valuenow", String(Math.round(yuzde)));
  durum(a.sapti ? (GERCEK ? "Rotadan çıktınız. Rota yeniden hesaplanıyor…" : "Rotadan çıktınız. Canlı rota yok (örnek veri).") : a.zayif ? "Konum zayıf" : "", !!a.sapti);
}
let sinirKum = null, sonUyariMs = null; // rota nokta mesafeleri (sınır indeksi için), son sesli uyarı zamanı
function hizYaz(hiz) { // km/sa: yalnız gerçek konum kaynağından; benzetimde ya da hız yoksa "–" (sahte değer yok)
  izleme.hizKmh = izleme.kaynak === "konum" && Number.isFinite(hiz) && hiz >= 0 ? Math.round(hiz * 3.6) : NaN;
  rozetYaz(izleme.sinir ?? null, izleme.hizKmh);
}
/** Rozet: sınır varsa halka + sayı, yoksa "–"; aşımda uyarı rengi (+ şalter açıksa 30 sn'de bir sesli uyarı). */
function rozetYaz(sinir, hizKmh, tMs = performance.now()) {
  izleme.sinir = sinir; const r = $("hiz"), asim = asimMi(hizKmh, sinir);
  $("hizDeger").textContent = Number.isFinite(hizKmh) ? String(hizKmh) : "–";
  $("hizSinir").textContent = sinir ?? ""; $("hizSinir").hidden = sinir == null; r.classList.toggle("sinirli", sinir != null); r.classList.toggle("asim", asim);
  r.setAttribute("aria-label", `Hız ${Number.isFinite(hizKmh) ? hizKmh + " km/sa" : "bilinmiyor"}, sınır ${sinir ?? "bilinmiyor"}${asim ? ", sınır aşıldı" : ""}`);
  if (asim && ayar.sinirUyari && uyariZamani(sonUyariMs, tMs)) { sonUyariMs = tMs; izleme.sinirUyarilari = (izleme.sinirUyarilari ?? 0) + 1; ses.konus("Hız sınırını aştınız", false); }
}
izleme.rozet = rozetYaz; izleme.halka = () => harita.getPaintProperty("dogruluk", "circle-radius"); // test: sürüş dışı hız göstermek için (gerçek konum hızı Playwright'ta verilemez)
let sonOrnekT = null, varisSoylendi = false, surusT0 = 0, hizRef = null, hizSon = NaN;
/** coords.speed yoksa ardışık konumlardan hız (≥2 sn aralıkta güncellenir; arada son değer). */
function hizBul(p, t) {
  if (Number.isFinite(p.coords.speed)) return p.coords.speed;
  const s = { lat: p.coords.latitude, lon: p.coords.longitude, t, dog: p.coords.accuracy ?? 0 }, v = konumdanHiz(hizRef, s, mesafe);
  if (!hizRef || t - hizRef.t >= 2000) { if (Number.isFinite(v)) hizSon = v; hizRef = s; }
  return hizSon;
}
function ornek(lat, lon, dog, hiz, tMs, yonG = NaN) {
  if (!surus || varildi || yenidenBekliyor) return;
  sonHiz = hiz; gpsYon = yonG; if (sonOrnekT != null) sonAralik = tMs - sonOrnekT; sonOrnekT = tMs;
  const a = surus.ornekle(lat, lon, dog, hiz, tMs);
  hizYaz(hiz);
  if (a.sapti && GERCEK && hedef && tMs - sonYenidenMs > 15000) { goster(a); yenidenRota(lat, lon, tMs); return; }
  goster(a);
  if (!varisSoylendi && a.kalanRotaM <= 30) { varisSoylendi = true; const v = "Hedefe ulaştınız"; ses.konus(v, true); izleme.anonslar.push(v); }
  if (a.vardi) { varildi = true; if (!varisSoylendi) { varisSoylendi = true; ses.konus("Hedefe ulaştınız", true); izleme.anonslar.push("Hedefe ulaştınız"); } bitir(); return; }
  const m = rota.manevralar;
  const man = m[1 + (a.anonsIdx >= 0 ? a.anonsIdx : a.manevraIdx)];
  const m2 = a.ardindanIdx >= 0 ? m[1 + a.ardindanIdx] : null, m3 = a.ardindan2Idx >= 0 ? m[1 + a.ardindan2Idx] : null;
  // Metin, ayrıntı süzgeci, tekrar önleme ve öncelikli kuyruk ortak core motorunda (PwaAnons).
  if (a.anons && man) { const t = ses.manevra(a.anons, a.manevraKalanM, a.anonsIdx >= 0 ? a.anonsIdx : a.manevraIdx, man, m2, m3, tMs); if (t) izleme.anonslar.push(t); }
}
function bitir() {
  clearInterval(zamanlayici); if (izId != null) navigator.geolocation.clearWatch(izId);
  ist = istatistikEkle(ist, toplamM / 1000, new Date()); yaz(ls, "sapak.ist", ist);
  ekranKilit(false); clearTimeout(takipZ);
  $("varisAd").textContent = hedef?.ad ?? rota.manevralar.at(-1)?.sokak ?? ""; $("varisAd").title = $("varisAd").textContent; $("vSaat").textContent = saatYazi(Date.now()); $("vSure").textContent = sureYazi((Date.now() - surusT0) / 1000); $("vKm").textContent = kmYazi(toplamM);
  $("varis").hidden = false; rotaSoluk(true); surusUstuGizle();
  // Konum işareti kartın arkasında kalmasın: kart yüksekliği kadar alt pay.
  if (sonKonum) harita.easeTo({ center: [sonKonum[1], sonKonum[0]], padding: { top: 0, bottom: $("varis").offsetHeight + 24, left: 0, right: 0 }, duration: sureAz(500) });
}
// Bitir: kendiliğinden kapanma yok. Genel görünüm (pitch 0), rota temizlenir, açılış moduna dönülür (Başla yeniden görünmez).
$("varisBitir").onclick = () => {
  if (sonKonum && aktifMod === "car") parkYaz(parkYer(sonKonum[0], sonKonum[1], Date.now())); // araçla sürüş bitti: son konum = park yeri (yürüyüş/bisiklette park yeri sayılmaz)
  $("varis").hidden = true; rotaSoluk(false); surus = null; mod = "acilis"; rota = null; liste = []; hedef = null; rotaYaz(null); altYaz(); $("ara").value = "";
  harita.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
  if (sonKonum) { puckYaz(sonKonum); harita.easeTo({ center: [sonKonum[1], sonKonum[0]], zoom: 15, pitch: 0, bearing: 0, duration: sureAz(600) }); } else harita.easeTo({ pitch: 0, bearing: 0, duration: sureAz(600) });
  ekranGoster();
};
function surusUstuGizle() { $("surusCubuk").hidden = true; $("hiz").hidden = true; $("odakla").hidden = true; $("yigin").hidden = true; }
let zamanlayici = null, izId = null, sonOrnekMs = 0;
function benzetim() {
  // Örnek iz: rota boyunca sabit hız; sanal saat her adımda 1 sn ilerler (hizlandir ile gerçek aralık kısalır).
  izleme.kaynak = "benzetim";
  const hiz = Math.min(70, Number(param.get("hiz")) || 14), hizlandir = Number(param.get("hizlandir")) || 1;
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
  try { if (ac && ayar.ekranAcik && "wakeLock" in navigator) kilit = await navigator.wakeLock.request("screen"); else { await kilit?.release(); kilit = null; } } catch { /* izin/Pil tasarrufu: sürüş etkilenmez */ }
}
// Arka plandan dönüş (sürüş sürüyor): iOS/Android arka planda watchPosition'ı donduruyor/öldürüyor ve ses kuyruğu eskiyor.
// Kuyruk + tekrar-önleme sıfırlanır (eski anonslar okunmaz, güncel manevra bir kez söylenir), izleme baştan kurulur, tek anlık konum mevcut ornek() akışına verilir
// (rotaya oturtma / sapma → yeniden rota orada). Benzetimde gerçek konum yok: yalnız ses sıfırlanır.
function surusToparla() {
  ses.sifirla(); izleme.toparlama = (izleme.toparlama ?? 0) + 1;
  if (izleme.kaynak !== "konum" || !("geolocation" in navigator)) return;
  konumIzle();
  navigator.geolocation.getCurrentPosition(konumOrnek, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && surus && !varildi) { ekranKilit(true); surusToparla(); } });
// watchPosition kurulumu (başlangıç + arka plan dönüşü): eskisi kapatılır, çift izleme olmaz.
function konumIzle() {
  if (izId != null) navigator.geolocation.clearWatch(izId);
  izleme.izleKurulum = (izleme.izleKurulum ?? 0) + 1;
  izId = navigator.geolocation.watchPosition(konumOrnek,
    () => { navigator.geolocation.clearWatch(izId); izId = null; durum("Konum yok: örnek iz benzetimi."); benzetim(); },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
}
function konumOrnek(p) { sonOrnekMs = performance.now(); temaKonum = [p.coords.latitude, p.coords.longitude]; dogrulukYaz(p.coords.latitude, p.coords.longitude, p.coords.accuracy); ornek(p.coords.latitude, p.coords.longitude, p.coords.accuracy ?? 0, hizBul(p, sonOrnekMs), sonOrnekMs, p.coords.heading ?? NaN); }
$("basla").onclick = () => {
  ses.kilitAc(); // iOS: konuşma yalnız dokunuştan sonra açılır
  ses.onYukle(["Hedefe ulaştınız"]); // nöral: model ısınır, sabit cümle önceden üretilir (bellek)
  surusKur(); baslangicOzeti();
  mod = "surus"; sayfa = null; $("varis").hidden = true; rotaSoluk(false); ekranGoster();
  $("manevra").hidden = true; $("serit").hidden = true; $("ilerI").style.width = "0"; $("ilerOk").style.left = "0"; sinirKum = null; sonUyariMs = null; rozetYaz(null, NaN);
  sonKonum = null; sonYon = rotaYonu(rota.nokta, 0); izleme.hedefYon = sonYon; sonHiz = 0; sonOrnekT = null; kademe = 0; yakinSon = false; altOpaklik(0);
  puckYaz(rota.nokta[0], sonYon);
  { const b = BASLA[aktifMod] ?? BASLA.car; kamKilitle(b.sure); // geçiş bitmeden takip araya girmez
    harita.easeTo({ center: [rota.nokta[0][1], rota.nokta[0][0]], zoom: b.zoom, pitch: b.pitch, bearing: sonYon, padding: takipPadding(), duration: sureAz(b.sure), easing: INOUT }); }
  takipDegistir(true); ekranKilit(true);
  if (param.has("benzetim") || !("geolocation" in navigator)) { benzetim(); return; }
  izleme.kaynak = "konum";
  konumIzle();
  // GPS boşluğu (tünel): her saniye yalnız gösterim için tahmin (anons üretmez).
  zamanlayici = setInterval(() => {
    if (!surus || varildi || performance.now() - sonOrnekMs < 2500) return;
    const a = surus.tahmin(performance.now());
    if (a.ilerlemeM > (izleme.ani?.ilerlemeM ?? 0)) goster(a);
  }, 1000);
};

// --- Harita kontrolleri: pusula (sürüşte) + Konumum; yakınlaştırma düğmesi yok (iki parmak) ---
$("pusula").onclick = () => harita.easeTo({ bearing: 0, pitch: 0, duration: 300 });
$("konumum").onclick = async () => {
  try { const k = await konumAl(); puckYaz(k); harita.flyTo({ center: [k[1], k[0]], zoom: Math.max(harita.getZoom(), 15), duration: 600 }); } catch (err) { durum(err.message); }
};

// --- Çipler: Ev / İş / son hedef (yalnız ad; adres yok) ---
function yereGit(y) { if (y) hedefSec(y); else sekmeAc("yerler"); }
$("cipEv").onclick = () => yereGit(yerler.ev); $("cipIs").onclick = () => yereGit(yerler.is); $("cipSon").onclick = () => yereGit(yerler.son[0]);
$("cipOrnek").onclick = () => { rota = ORNEK_ROTALAR[0]; rotalariGoster(ORNEK_ROTALAR, "Karaköy (örnek)"); };

// --- Sekmeler ve sayfalar ---
const SEKMELER = [["harita", "Harita"], ["yerler", "Yerler"], ["profil", "Profil"], ["ayarlar", "Ayarlar"]];
function sekmeCiz() {
  const akt = sayfa || "harita";
  $("sekme").innerHTML = SEKMELER.map(([k, a]) => `<button class="sk-b" data-sekme="${k}"${k === akt ? ' aria-current="page"' : ""}><span class="sk-k"><svg viewBox="0 0 24 24" aria-hidden="true">${sekmeSimge(k)}</svg></span><span class="sk-e">${a}</span></button>`).join("");
}
function sekmeAc(k) { sayfa = k === "harita" ? null : k; if (k !== "ayarlar") ayarAlt = null; yerMenu = -1; if (mod !== "acilis") { mod = "acilis"; } ekranGoster(); sayfaCiz(); if (k === "ayarlar" || k === "profil") bilgiYukle(); }
// Tek kaynak yenilikler.json (kur.mjs dist'e kopyalar, SW kabuğunda): sürüm = ilk girdi; güncellemeden sonraki ilk açılışta o sürümün maddeleri bir kez.
async function yenilikYukle() {
  try { bilgi.yenilikler = await (await fetch("yenilikler.json")).json(); bilgi.surum = bilgi.yenilikler[0]?.surum ?? null; } catch { /* önbellekte de yok: sürüm satırı "–" */ }
}
function yenilikKontrol() {
  const y = bilgi.yenilikler[0]; if (!y || mod === "surus") return;
  const g = gorulenSurum(Object.keys(ls), ls.getItem("sapak.gorulenSurum"));
  if (g && yenilikGoster(g, y.surum)) { $("yenilikBas").textContent = `Yenilikler · ${y.surum}`; $("yenilik").querySelector("ul").innerHTML = y.maddeler.map((m) => `<li>${e(m)}</li>`).join(""); $("yenilik").hidden = false; }
  if (!g || yenilikGoster(g, y.surum)) ls.setItem("sapak.gorulenSurum", y.surum); // gösterildi (ya da ilk kurulum): bir daha çıkmaz
}
// Hap yalnız boş harita ekranında (açılış, sayfa yok, arama sonucu yok): üst-orta yerde arama sonucu/durum çıkar, hap örtmesin. Diğer yerlerde Ayarlar › Hakkında satırı.
const hapGuncelle = () => { $("guncHap").hidden = !(bekleyenSw && mod === "acilis" && !sayfa && !arama.acik); if (sayfa === "ayarlar") sayfaCiz(); };
const guncelleYukle = () => { onayli = true; bekleyenSw?.postMessage("skipWaiting"); };
async function bilgiYukle() {
  await yenilikYukle();
  try { const s = await navigator.storage?.estimate?.(); bilgi.onbellekMB = s?.usage != null ? Math.round(s.usage / 1048576) : null; } catch { bilgi.onbellekMB = null; }
  sayfaCiz();
}
function sayfaCiz() {
  if (!sayfa) return;
  const kutu = $(`sayfa-${sayfa}`).firstElementChild, y = kutu.scrollTop;
  kutu.innerHTML = sayfa === "yerler" ? yerlerHtml(yerler, new Date(), yerMenu)
    : sayfa === "profil" ? profilHtml(profil, ist, yerler, ayAnahtari(new Date()))
    : ayarlarHtml(ayar, ayarAlt, { ...bilgi, guncellemeHazir: !!bekleyenSw, wakeLock: "wakeLock" in navigator, trafikVar: GERCEK, sonSayisi: yerler.son.length, sesler: sesListe(), sesSecili: ses.sesSec()?.voiceURI });
  kutu.scrollTop = y;
}
function ekranGoster() {
  hapGuncelle();
  const s = !!sayfa && mod === "acilis", ac = mod === "acilis" && !s && !arama.acik, ro = mod === "rotalar", su = mod === "surus";
  ["yerler", "profil", "ayarlar"].forEach((k) => { $(`sayfa-${k}`).hidden = sayfa !== k || !s; });
  $("arama").hidden = !ac; $("cipler").hidden = !ac;
  $("hedef").hidden = !ro; $("rotaPaneli").hidden = !ro; $("surusCubuk").hidden = !su;
  $("yigin").hidden = !su; $("konumum").hidden = s || su; // sürüşte pusula + ses; diğer ekranlarda Konumum
  $("ust-ortu").hidden = !ac;
  const son = yerler.son[0]; $("cipSon").hidden = !son; if (son) $("cipSon").lastElementChild.textContent = son.ad.split(",")[0]; // çipte adres değil yalnız etiket (CSS kısaltır)
  for (const [k, y, e] of [["cipEv", yerler.ev, "Ev"], ["cipIs", yerler.is, "İş"], ["cipSon", son, "Son hedef"]]) { const ad = y?.ad ? `${e}: ${y.ad}` : e; $(k).setAttribute("aria-label", ad); $(k).title = ad; } // metin kısalsa da tam ad
  $("sekme").hidden = !(ac || s); $("alt-ortu").hidden = $("sekme").hidden; $("sekme").dataset.aktif = sayfa || "harita"; sekmeCiz();
  $("hiz").hidden = !(su && ayar.hizGoster); if (!su) $("odakla").hidden = true;
  $("cipOrnek").hidden = GERCEK;
  balonlariYenile(); altHesapla();
}
// Atıf (lisans gereği görünür) alttaki en üst panelin üstünde kalır; hız rozeti ve Odakla sürüş çubuğunun üstüne oturur.
function altHesapla() {
  const H = innerHeight, tepeler = ["rotaPaneli", "surusCubuk", "cipler", "sekme"].map($).filter((n) => !n.hidden).map((n) => n.getBoundingClientRect().top).filter((t) => t > 0);
  const rp = $("rotaPaneli"); // Konumum rota sayfasının hemen üstünde (başka yerde CSS varsayılanı: çip satırıyla aynı hiza)
  document.documentElement.style.setProperty("--konum-b", rp.hidden ? "" : `calc(${Math.round(H - rp.getBoundingClientRect().top)}px + var(--ara))`);
  document.documentElement.style.setProperty("--alt-h", tepeler.length ? `${Math.round(H - Math.min(...tepeler) + 8)}px` : "0px");
  const sc = $("surusCubuk"); if (!sc.hidden) document.documentElement.style.setProperty("--ust-bar", `${Math.round(H - sc.getBoundingClientRect().top)}px`);
}
const ro = new ResizeObserver(altHesapla); ["rotaPaneli", "surusCubuk"].forEach((k) => ro.observe($(k))); addEventListener("resize", altHesapla);

// --- Ayarlar: her seçenek gerçekten bağlı ---
const DEGER = { mod: ["car", "pedestrian", "bicycle"], alt: [1, 2, 3], ses: ["ac", "uyari", "kapali"], sesTur: ["noral", "cihaz"], tema: ["sistem", "acik", "koyu"], takipS: [5, 10, 0] };
function ayarUygula(k) {
  kaydet();
  if (k === "tema") temaUygula();
  if (k === "bina3b") { bina3bAc(harita, ayar.bina3b); sahneMerkez = null; }
  if (k === "trafik") trafikUygula();
  if (k === "ses" || k === "erken") { ses.ayrintiDegistir(ayrintiDuzeyi(ayar)); ses.acik = ayar.ses !== "kapali"; if (!ses.acik) ses.sustur(); sesTusYaz(); }
  if (k === "sesTur") { ses.tur = ayar.sesTur; if (ayar.sesTur === "noral" && !ses.noral?.hazir) noralKurulu().then((v) => v && noralYukle()); }
  if (k === "duzey") ses.duzey = ayar.duzey / 100;
  if (k === "hiz") ses.hiz = ayar.hiz;
  if (k === "sinirUyari") sonUyariMs = null;
  if (k === "hizGoster") $("hiz").hidden = !(mod === "surus" && ayar.hizGoster);
  if (k === "ekranAcik" && mod === "surus") ekranKilit(true);
  if (k === "mod" && mod !== "rotalar") aktifMod = ayar.mod;
  sayfaCiz();
}
function kaydirici(k, ev) {
  const r = k.getBoundingClientRect(), min = Number(k.dataset.min), max = Number(k.dataset.max), key = k.dataset.k, adim = key === "duzey" ? 10 : 0.1;
  const ham = min + Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * (max - min), v = Math.round(Math.round(ham / adim) * adim * 10) / 10;
  const yeni = Math.min(max, Math.max(min, v)); if (yeni === ayar[key]) return; ayar[key] = yeni;
  const p = ((yeni - min) / (max - min)) * 100; k.querySelector(".kdolu").style.width = `${p}%`; k.querySelector(".ktopuz").style.left = `${p}%`; k.setAttribute("aria-valuenow", String(yeni));
  const d = k.closest(".blok")?.querySelector(".metin .alt"); if (d) d.textContent = key === "hiz" ? `${yeni.toFixed(1).replace(".", ",")}x` : String(yeni);
  kaydet(); if (key === "duzey") ses.duzey = yeni / 100; else ses.hiz = yeni;
}
document.addEventListener("pointerdown", (ev) => { const k = ev.target.closest(".kay[data-k]:not([aria-disabled])"); if (!k) return; k.setPointerCapture(ev.pointerId); k.classList.add("is-surukle"); kaydirici(k, ev); k._s = true; });
document.addEventListener("pointermove", (ev) => { const k = ev.target.closest?.(".kay[data-k]"); if (k?._s) kaydirici(k, ev); });
document.addEventListener("pointerup", (ev) => { const k = ev.target.closest?.(".kay[data-k]"); if (k) { k._s = false; k.classList.remove("is-surukle"); sayfaCiz(); } });
document.addEventListener("click", async (ev) => {
  const t = ev.target, c = (s) => t.closest(s);
  let h;
  if ((h = c(".sk-b[data-sekme]"))) return sekmeAc(h.dataset.sekme);
  if (c("[data-yenilik-tamam]")) { $("yenilik").hidden = true; return; }
  if (!sayfa) return;
  if ((h = c("[data-sekme]"))) return sekmeAc(h.dataset.sekme);
  if ((h = c(".salter[data-k]:not(:disabled)"))) { ayar[h.dataset.k] = !ayar[h.dataset.k]; return ayarUygula(h.dataset.k); }
  if ((h = c(".seg button[data-k]:not(:disabled)"))) { const k = h.dataset.k; ayar[k] = DEGER[k][Number(h.dataset.i)]; if (k === "mod") aktifMod = ayar.mod; return ayarUygula(k); }
  if ((h = c("[data-adim]:not(:disabled)"))) { const [k, d] = h.dataset.adim.split(":"), mn = k === "hiz" ? 0.7 : 0, mx = k === "hiz" ? 1.4 : 100; ayar[k] = Math.round(Math.min(mx, Math.max(mn, ayar[k] + Number(d))) * 10) / 10; return ayarUygula(k); }
  if ((h = c("[data-git]"))) { ayarAlt = h.dataset.git; return sayfaCiz(); }
  if (c("[data-geri]")) { ayarAlt = null; return sayfaCiz(); }
  if ((h = c("[data-islem]"))) return islem(h.dataset.islem);
  if ((h = c("[data-yer]"))) { const k = h.dataset.yer, y = k === "ev" ? yerler.ev : k === "is" ? yerler.is : yerler.son[Number(k.split(":")[1])]; return y ? hedefSec(y) : durum(`${k === "ev" ? "Ev" : "İş"} için önce son gidilenlerden birini seç (⋯ menüsü).`); }
  if ((h = c("[data-park]"))) {
    const a = h.dataset.park;
    if (a === "sil") { parkYaz(null); return sayfaCiz(); }
    if (a === "git" && yerler.park) { aktifMod = "pedestrian"; return hedefSec({ ...yerler.park, park: true }); } // yürüme rotası; son gidilenlere yazılmaz
    if (a === "yap") { try { const k = await konumAl(); parkYaz(parkYer(k[0], k[1], Date.now())); } catch (err) { durum(err.message); } return sayfaCiz(); }
  }
  if ((h = c("[data-menu]"))) { const i = Number(h.dataset.menu); yerMenu = yerMenu === i ? -1 : i; return sayfaCiz(); }
  if ((h = c("[data-eylem]"))) {
    const [a, i] = h.dataset.eylem.split(":"), y = yerler.son[Number(i)]; if (!y) return;
    if (a === "ev" || a === "is") { yerler[a] = { ad: y.ad, lat: y.lat, lon: y.lon }; yaz(ls, `sapak.${a}`, yerler[a]); } else if (a === "kayit") { yerler.kayit = kayitDegistir(yerler.kayit, y); yaz(ls, "sapak.kayit", yerler.kayit); } else { yerler.son = yerler.son.filter((_, j) => j !== Number(i)); yaz(ls, "sapak.son", yerler.son); }
    yerMenu = -1; return sayfaCiz();
  }
});
async function islem(ad) {
  if (ad === "noralIndir") return noralKur();
  if (ad === "dinle") { ses.kilitAc(); ses.dene(); return; }
  if (ad.startsWith("sesAd:")) { ayar.sesAd = ad.slice(6); ses.sesAd = ayar.sesAd; kaydet(); ses.dene(); return sayfaCiz(); }
  if (ad === "sil" && confirm("Son gidilenler silinsin mi? Geri alınamaz.")) { yerler.son = []; yaz(ls, "sapak.son", []); }
  else if (ad === "onbellek" && confirm("Önbellek temizlensin mi? Uygulama yeniden yüklenir.")) { try { await Promise.all((await caches.keys()).filter((k) => k.startsWith("sapak-")).map((k) => caches.delete(k))); } catch { /* önbellek yok */ } location.reload(); return; }
  else if (ad === "yukle") guncelleYukle();
  else if (ad === "guncelle") {
    bilgi.guncelleme = "Denetleniyor…"; sayfaCiz();
    try { const k = await navigator.serviceWorker?.getRegistration(); if (!k) bilgi.guncelleme = "Çevrimdışı kabuk kayıtlı değil"; else { await k.update(); bilgi.guncelleme = "Denetlendi · yeni sürüm varsa yüklenir"; } } catch { bilgi.guncelleme = "Bağlantı yok · yeniden dene"; }
  } else if (ad === "lisans") bilgi.lisansAcik = !bilgi.lisansAcik;
  else if (ad === "kimlik") { const a = prompt("Adın", profil.ad); if (a != null) { profil.ad = a.trim().slice(0, 40); const r = prompt("Araç adı (ör. Beyaz Clio)", profil.arac); if (r != null) profil.arac = r.trim().slice(0, 40); yaz(ls, "sapak.profil", profil); } }
  sayfaCiz(); if (ad === "sil") bilgiYukle();
}

$("ara").disabled = !GERCEK; $("arama").onclick = () => { if (GERCEK) arama.ac(); }; // alan salt okunur: dokununca tam ekran arama if (!GERCEK) $("ara").placeholder = "Örnek mod · arama kapalı";
setInterval(temaUygula, 60000); // gün doğumu/batımı: dakikada bir yeniden hesapla
temaUygula();
if (GERCEK) { mod = "acilis"; $("basla").disabled = true; } else { mod = "rotalar"; liste = ORNEK_ROTALAR; $("hedefAd").textContent = "Karaköy (örnek)"; satirlariKur(); balonlariYenile(); rotaPaneliYaz(); }
// Açılış: izin önceden verildiyse (soru çıkarmadan) konuma 3B sokak görünümüyle gel; izin yoksa sabit merkezde kal, "konumum" düğmesi sorar.
if (GERCEK) (navigator.permissions?.query({ name: "geolocation" }) ?? Promise.reject()).then((d) => d.state === "granted" && konumAl()).then((k) => { if (k && mod === "acilis") { puckYaz(k); harita.jumpTo({ center: [k[1], k[0]], zoom: 16, pitch: 45 }); } }).catch(() => {});
ekranGoster();
// test/kıyas bağlantıları (yalnız bu sayfa): ?sekme=yerler|profil|ayarlar[-alt], ?baslat=1 (sürüşü başlat)
if (param.get("sekme")) { const [k, alt] = param.get("sekme").split("-"); ayarAlt = alt || null; sekmeAc(k); }
if (param.has("baslat") && !$("basla").disabled) $("basla").click();

yenilikYukle().then(yenilikKontrol);
// --- Service worker: çevrimdışı kabuk. Yeni sürüm kendiliğinden devralmaz: "waiting" olunca (ilk kurulum hariç) "Güncelle" hapı çıkar,
// dokununca SW'ye skipWaiting gider, controllerchange'te sayfa bir kez yenilenir. Denetim: açılış, görünür olunca, saatte bir. ---
if ("serviceWorker" in navigator) {
  let yenilendi = false;
  navigator.serviceWorker.register("sw.js").then((k) => {
    izleme.swKayitli = true;
    const bekliyor = (w) => { if (w && navigator.serviceWorker.controller) { bekleyenSw = w; hapGuncelle(); } }; // denetleyici yoksa ilk kurulum: hap yok
    bekliyor(k.waiting);
    // İlk kurulum (updatefound anında etkin worker yok) güncelleme değildir: clients.claim ile "installed" olayı yarışıp hapı çıkarıyordu.
    k.addEventListener("updatefound", () => { const w = k.installing, ilk = !k.active; w?.addEventListener("statechange", () => { if (w.state === "installed" && !ilk) bekliyor(w); }); });
    const denetle = () => k.update().catch(() => {});
    denetle(); setInterval(denetle, 3600000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") denetle(); });
  }).catch(() => { /* hata.js unhandledrejection değil: kayıt başarısızsa çevrimdışı kabuk yok, uygulama çalışır */ });
  $("guncHap").onclick = guncelleYukle;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (onayli && !yenilendi) { yenilendi = true; location.reload(); } });
}
