// Sapak PWA: tek sayfa. Sürüş kararı ortak Kotlin core'dan (window.core, PwaKopru.kt); burada yalnız ekran, konum ve ses.
// Ekranlar onaylı telefon tasarımından (stil.css, sayfalar.js): açılış, rota seçimi, sürüş, Yerler, Profil, Ayarlar.
import { hataDinle, hatalar } from "./hata.js";
import { ORNEK_ROTALAR } from "./veri.js";
import { Ses } from "./anons.js";
import { rotadaKes, uzunluk } from "./geo.js";
import { ARAC_URL } from "./ayar.js";
import { cizgiVeri, cokCizgiVeri, kullaniciJesti } from "./mantik.js";
import { rotalariCoz, sonuclariCoz } from "./tomtom.js";
import { ayarYukle, ayarKaydet, ayrintiDuzeyi, oku, yaz, sonEkle, istatistikEkle, ayAnahtari } from "./depo.js";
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
const yerler = { ev: oku(ls, "sapak.ev", null), is: oku(ls, "sapak.is", null), son: oku(ls, "sapak.son", []) };
let ist = oku(ls, "sapak.ist", { km: 0, surus: 0, ay: {} });
const profil = oku(ls, "sapak.profil", { ad: "", arac: "" });
const kaydet = () => ayarKaydet(ls, ayar);
let mod = "acilis", sayfa = null, ayarAlt = null, yerMenu = -1, aktifMod = ayar.mod; // mod: acilis | rotalar | surus
const bilgi = { surum: null, onbellekMB: null, guncelleme: null, lisansAcik: false };

// --- Tema: Sistem / Açık / Koyu ---
const STIL = "https://tiles.openfreemap.org/styles/liberty"; // açık/koyu fark sahne.js paletinden gelir
const sistemKoyu = matchMedia("(prefers-color-scheme: dark)");
const temaParam = ["acik", "koyu"].includes(param.get("tema")) ? param.get("tema") : null; // test/kıyas: ?tema=acik|koyu (kaydedilmez)
const etkinTema = () => temaParam || (ayar.tema === "sistem" ? (sistemKoyu.matches ? "koyu" : "acik") : ayar.tema);
const renk = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
let haritaStil = etkinTema();
document.documentElement.dataset.tema = haritaStil;
function temaUygula() {
  document.documentElement.dataset.tema = etkinTema();
  if (harita && haritaStil !== etkinTema()) { haritaStil = etkinTema(); harita.setStyle(STIL); }
}

// --- Harita (MapLibre GL JS + OpenFreeMap, anahtarsız) ---
let rota = GERCEK ? null : ORNEK_ROTALAR[0], liste = [], surus = null, varildi = false, toplamM = 0;
const harita = new maplibregl.Map({ container: "harita", style: STIL, center: [29.017, 41.033], zoom: 13.5, attributionControl: { compact: true } });
// MapLibre küçük atıf ilk yüklemede açık gelir ve çiplerin üstüne biner: kapalı (i) olarak başlat; dokununca açılır (OSM atıf rehberi küçük ekranda buna izin verir).
harita.once("load", () => { const a = document.querySelector(".maplibregl-ctrl-attrib"); a?.classList.remove("maplibregl-compact-show"); a?.removeAttribute("open"); });
izleme.gorunum = () => ({ z: harita.getZoom(), pitch: harita.getPitch() }); // test: açılış görünümü (konum içermez)
function rotaYaz(nokta) { const v = cizgiVeri(nokta); izleme.rotaOge = v.features.length; harita.getSource("rota")?.setData(v); }
const altYaz = () => harita.getSource("alt")?.setData(cokCizgiVeri(liste.filter((r) => r !== rota).map((r) => r.nokta)));
const nokta = ([la, lo]) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lo, la] } });
function katmanlar() {
  const cizgi = { "line-cap": "round", "line-join": "round" };
  harita.addSource("alt", { type: "geojson", data: cokCizgiVeri(liste.filter((r) => r !== rota).map((r) => r.nokta)) });
  harita.addSource("rota", { type: "geojson", data: cizgiVeri(rota?.nokta) });
  harita.addLayer({ id: "alt-kenar", type: "line", source: "alt", layout: cizgi, paint: { "line-color": renk("--p-gri-kenar"), "line-width": 11 } });
  harita.addLayer({ id: "alt", type: "line", source: "alt", layout: cizgi, paint: { "line-color": renk("--p-gri-rota"), "line-width": 5.5 } });
  harita.addLayer({ id: "rota-hale", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota-golge"), "line-width": 22, "line-opacity": 0.35, "line-blur": 8 } });
  harita.addLayer({ id: "rota-kenar", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota-kenar"), "line-width": 16 } });
  harita.addLayer({ id: "rota", type: "line", source: "rota", layout: cizgi, paint: { "line-color": renk("--p-rota"), "line-width": 10 } });
  harita.addSource("arac", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  harita.addLayer({ id: "arac", type: "circle", source: "arac", paint: { "circle-radius": 11, "circle-color": renk("--p-vurgu"), "circle-stroke-width": 3.5, "circle-stroke-color": renk("--beyaz") } });
  yuruyusCizgisi();
  izleme.rotaCizildi = true; izleme.rotaOge = rota ? 1 : 0;
}
// Sahne (palet, 3B bina, ağaç, ışık) önce, rota katmanları üstüne; tema değişince stil yeniden yüklenir ve ikisi de yeniden eklenir.
let sahneMerkez = null;
harita.on("style.load", () => { sahneUygula(harita, haritaStil === "koyu", ayar.bina3b); sahneMerkez = null; katmanlar(); });
harita.on("load", () => { izleme.haritaHazir = true; sigdir(); });
// Ağaç/pencere verisi yalnız z>=15'te ve kadraj ~150 m kayınca üretilir (performans).
harita.on("idle", () => {
  if (harita.getZoom() < SAHNE_MIN_ZOOM || !ayar.bina3b) return;
  const c = harita.getCenter();
  if (sahneMerkez && Math.abs(c.lat - sahneMerkez.lat) < 0.0015 && Math.abs(c.lng - sahneMerkez.lng) < 0.0015) return;
  try { sahneUret(harita, haritaStil === "koyu"); sahneMerkez = c; } catch { /* kaynak karoları hazır değil: sonraki idle'da denenir */ }
});
function sigdir() {
  if (!rota) return;
  const b = new maplibregl.LngLatBounds(); rota.nokta.forEach(([la, lo]) => b.extend([lo, la]));
  harita.fitBounds(b, { padding: { top: 120, bottom: 320, left: 40, right: 40 }, duration: 0 });
}
/** Yürüyüşte rota noktalı çizilir (taslak: kenar 16 + nokta dizisi 9), diğer modlarda düz çizgi. */
function yuruyusCizgisi() {
  if (!harita.getLayer("rota")) return;
  const y = aktifMod === "pedestrian";
  harita.setPaintProperty("rota", "line-dasharray", y ? [0.01, 1.9] : null);
  harita.setPaintProperty("rota", "line-width", y ? 9 : 10);
  harita.setPaintProperty("rota-kenar", "line-width", y ? 16 : 16);
  harita.setLayoutProperty("rota-hale", "visibility", y ? "none" : "visible");
}

// --- Rota seçimi: süre balonları (haritada), alt sayfa ---
let balonlar = [];
const sureYazi = (s) => { const dk = Math.max(1, Math.round(s / 60)); return dk >= 60 ? `${Math.floor(dk / 60)} sa ${dk % 60} dk` : `${dk} dk`; };
const kmYazi = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(m)} m`);
const saatYazi = (ms) => new Date(ms).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
const ARAC_SIMGE = '<svg width="22" height="18" viewBox="0 0 24 20" class="ic"><path d="M3 12 5 6.5A2 2 0 0 1 6.9 5h10.2a2 2 0 0 1 1.9 1.5L21 12v4a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-11v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 12h18"/></svg>';
function balonlariYenile() {
  balonlar.forEach((b) => b.remove()); balonlar = [];
  if (mod !== "rotalar" || !liste.length) return;
  const digerler = [0.3, 0.7, 0.2];
  liste.forEach((r) => {
    const ana = r === rota, f = ana ? 0.5 : digerler[balonlar.length % 3] ?? 0.4;
    const sarmal = document.createElement("div"), b = document.createElement("button");
    b.className = `balon${ana ? " ana" : ""}`; b.role = "radio"; b.setAttribute("aria-checked", String(ana)); b.dataset.ad = r.ad;
    b.innerHTML = `<div class="s tab">${ana ? ARAC_SIMGE : ""}<span></span></div><div class="k tab"></div>`;
    b.querySelector("span").textContent = sureYazi(r.sureS); b.lastChild.textContent = kmYazi(r.mesafeM);
    b.setAttribute("aria-label", `${sureYazi(r.sureS)}, ${kmYazi(r.mesafeM)}${ana ? ", seçili rota" : ", rotayı seç"}`);
    b.onclick = () => rotaSec(r);
    sarmal.append(b); sarmal.style.zIndex = ana ? "2" : "1";
    const p = rotadaKes(r.nokta, uzunluk(r.nokta) * f).nokta;
    balonlar.push(new maplibregl.Marker({ element: sarmal, anchor: "bottom", offset: [0, -8] }).setLngLat([p[1], p[0]]).addTo(harita));
  });
}
function rotaPaneliYaz() {
  if (!rota) return;
  $("rSure").textContent = sureYazi(rota.sureS); $("rKm").textContent = kmYazi(rota.mesafeM);
  $("rVaris").textContent = `Varış ${saatYazi(Date.now() + rota.sureS * 1000)}`;
  $("rNot").hidden = !rota.gecikmeS; $("rNotYazi").textContent = rota.gecikmeS ? `Trafik gecikmesi +${Math.round(rota.gecikmeS / 60)} dk` : "";
  document.querySelectorAll("#mod button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mod === aktifMod)));
}
function rotaSec(r) {
  rota = r; surus = null; varildi = false;
  rotaYaz(rota.nokta); altYaz(); balonlariYenile(); rotaPaneliYaz();
}
function rotalariGoster(l, ad) {
  liste = l; mod = "rotalar"; sayfa = null; $("hedefAd").textContent = ad || hedef?.ad || "";
  rotaSec(l[0]); ekranGoster();
}
const durumKutu = $("durum"); let durumZ = null;
function durum(t, kalici) {
  clearTimeout(durumZ); durumKutu.textContent = t || ""; durumKutu.hidden = !t;
  if (t && !kalici) durumZ = setTimeout(() => { durumKutu.hidden = true; }, 6000);
}
$("geri").onclick = () => { mod = "acilis"; rota = null; liste = []; hedef = null; rotaYaz(null); altYaz(); $("ara").value = ""; ekranGoster(); };
document.querySelectorAll("#mod button").forEach((b) => { b.onclick = () => { if (b.disabled || b.dataset.mod === aktifMod) return; aktifMod = b.dataset.mod; yuruyusCizgisi(); if (hedef) hedefSec(hedef, true); else rotaPaneliYaz(); }; });
if (!GERCEK) document.querySelectorAll("#mod button:not([data-mod=car])").forEach((b) => { b.disabled = true; b.title = "Örnek modda yalnız araç rotası var"; });

// --- Araç (Cloudflare Worker): arama + rota. Anahtar PWA'da YOK; yanıt/konum diske yazılmaz, yalnız oturum belleği ---
async function aracGet(yol, sorgu) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sorgu)) (Array.isArray(v) ? v : [v]).forEach((x) => q.append(k, x));
  const r = await fetch(`${ARAC_URL}${yol}?${q}`, { cache: "no-store" });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).hata || "Harita hizmetine ulaşılamadı.");
  return r.json();
}
const aramaBellek = new Map(); // oturum içi önbellek (sayfa kapanınca gider)
let aramaZamani = null, aramaNo = 0, hedef = null, yenidenBekliyor = false, sonYenidenMs = -1e9;
function sonuclariYaz(l) {
  $("sonuc").replaceChildren(...l.map((s) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.innerHTML = `<span class="a1"></span><span class="a2"></span>`;
    b.firstChild.textContent = s.ad; b.lastChild.textContent = s.ayrinti;
    b.onclick = () => hedefSec(s);
    li.append(b); return li;
  }));
}
$("ara").oninput = () => {
  clearTimeout(aramaZamani);
  const q = $("ara").value.trim();
  if (q.length < 3) { aramaNo++; sonuclariYaz([]); return; }
  aramaZamani = setTimeout(() => ara(q), 500); // TomTom arama kotası dar: yazma bitince tek istek
};
async function ara(q) {
  const no = ++aramaNo, anahtar = q.toLocaleLowerCase("tr-TR");
  try {
    let s = aramaBellek.get(anahtar);
    if (!s) { const c = harita.getCenter(); s = sonuclariCoz(await aracGet("/search", { q, lat: c.lat.toFixed(4), lon: c.lng.toFixed(4), limit: 5 })); aramaBellek.set(anahtar, s); }
    if (no === aramaNo) { sonuclariYaz(s); if (!s.length) durum("Sonuç bulunamadı."); }
  } catch (err) { if (no === aramaNo) durum(err.message); }
}
function konumAl() {
  const k = param.get("konum"); // test/geliştirme: ?konum=lat,lon
  if (k) return Promise.resolve(k.split(",").map(Number));
  return new Promise((ok, red) => {
    if (!("geolocation" in navigator)) return red(new Error("Bu cihazda konum yok."));
    navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), () => red(new Error("Konum izni gerekli: başlangıç noktası bilinmiyor.")), { enableHighAccuracy: true, timeout: 10000 });
  });
}
/** Ayarlardaki rota seçenekleri Worker parametrelerine: ücretli yol/feribot kaçınma yalnız araç modunda (yaya/bisiklette TomTom desteklemez). */
const rotaSorgu = (bas, h) => ({ loc: `${bas[0].toFixed(5)},${bas[1].toFixed(5)}:${h.lat.toFixed(5)},${h.lon.toFixed(5)}`, maxAlternatives: ayar.alt - 1, travelMode: aktifMod,
  ...(aktifMod === "car" && (ayar.ucretli || ayar.feribot) ? { avoid: [ayar.ucretli && "tollRoads", ayar.feribot && "ferries"].filter(Boolean) } : {}) });
const rotaIste = async (bas, h) => rotalariCoz(await aracGet("/route", rotaSorgu(bas, h)));
async function hedefSec(h, modDegisti) {
  sonuclariYaz([]); $("ara").value = h.ad; hedef = h; durum("Rota hesaplanıyor…", true); $("basla").disabled = true;
  if (!modDegisti) { mod = "rotalar"; sayfa = null; $("hedefAd").textContent = h.ad; ekranGoster(); }
  try {
    const l = await rotaIste(await konumAl(), h);
    rotalariGoster(l, h.ad); sigdir(); $("basla").disabled = false; durum("");
    if (!modDegisti) { yerler.son = sonEkle(yerler.son, h, Date.now()); yaz(ls, "sapak.son", yerler.son); }
  } catch (err) { durum(err.message, true); if (modDegisti) { aktifMod = "car"; rotaPaneliYaz(); } }
}

// --- Ses ---
const ses = new Ses(ayrintiDuzeyi(ayar)); ses.hiz = ayar.hiz; ses.duzey = ayar.duzey / 100; ses.acik = ayar.ses !== "kapali";
const sesTusYaz = () => $("sesTus").setAttribute("aria-pressed", String(ayar.ses !== "kapali"));
sesTusYaz();
$("sesTus").onclick = () => { ayar.ses = ayar.ses === "kapali" ? "ac" : "kapali"; ayarUygula("ses"); };

// --- Sürüş: core SurusIzleyici (Android Ekranlar.kt akışının aynası) ---
function surusKur() {
  const sonra = rota.manevralar.slice(1);
  surus = new core.harita.core.PwaSurus(new Float64Array(rota.nokta.flat()), new Int32Array(sonra.map((x) => x.mesafeM)), sonra.map((x) => x.tur));
  varildi = false; toplamM = uzunluk(rota.nokta);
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
let sonKonum = null, takipZ = null;
const kameraTakip = () => harita.easeTo({ center: [sonKonum[1], sonKonum[0]], duration: 300 });
// Kullanıcı haritayı kaydırır/yakınlaştırır/döndürürse takip kapanır, "Odakla" çıkar; programatik kamera (originalEvent yok) sayılmaz.
// Ayarlardaki "Takibe otomatik dönüş" süresi dolunca takip kendiliğinden açılır (0 = kapalı).
function takipDegistir(acik) {
  izleme.takip = acik; $("odakla").hidden = acik || !surus;
  clearTimeout(takipZ);
  if (!acik && ayar.takipS > 0) takipZ = setTimeout(() => { if (surus && !izleme.takip) { takipDegistir(true); if (sonKonum) kameraTakip(); } }, ayar.takipS * 1000);
}
["dragstart", "zoomstart", "rotatestart", "pitchstart"].forEach((o) => harita.on(o, (ev) => { if (surus && kullaniciJesti(ev)) takipDegistir(false); }));
$("odakla").onclick = () => { takipDegistir(true); if (sonKonum) kameraTakip(); };
$("genel").onclick = () => { takipDegistir(false); sigdir(); };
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
    $("manevraMesafe").textContent = kmYazi(kalan); $("manevraMetin").textContent = man.sokak; seritYaz(man);
  }
  const k = rotadaKes(rota.nokta, a.ilerlemeM); // geçilmiş rota kırpılır (Android G-logo-sapak)
  rotaYaz(k.kalan);
  harita.getSource("arac")?.setData(nokta(k.nokta));
  sonKonum = k.nokta; if (izleme.takip) kameraTakip();
  // Kalan süre/varış: kalan mesafenin toplama oranıyla rota süresinden türetilir (ayrı süre kaynağı yok).
  const oran = toplamM > 0 ? Math.min(1, Math.max(0, a.kalanRotaM / toplamM)) : 1, kalanS = rota.sureS * oran;
  $("kSure").textContent = sureYazi(kalanS); $("kKm").textContent = kmYazi(a.kalanRotaM); $("kVaris").textContent = `Varış ${saatYazi(Date.now() + kalanS * 1000)}`;
  const yuzde = toplamM > 0 ? Math.min(100, Math.max(0, (a.ilerlemeM / toplamM) * 100)) : 0;
  $("ilerI").style.width = `${yuzde}%`; $("ilerOk").style.left = `${yuzde}%`; $("ilerleme").setAttribute("aria-valuenow", String(Math.round(yuzde)));
  durum(a.sapti ? (GERCEK ? "Rotadan çıktınız. Rota yeniden hesaplanıyor…" : "Rotadan çıktınız. Canlı rota yok (örnek veri).") : a.zayif ? "Konum zayıf" : "", !!a.sapti);
}
function hizYaz(hiz) { // km/sa: yalnız gerçek konum kaynağından; benzetimde ya da hız yoksa "–" (sahte değer yok)
  $("hizDeger").textContent = izleme.kaynak === "konum" && Number.isFinite(hiz) && hiz >= 0 ? String(Math.round(hiz * 3.6)) : "–";
}
function ornek(lat, lon, dog, hiz, tMs) {
  if (!surus || varildi || yenidenBekliyor) return;
  const a = surus.ornekle(lat, lon, dog, hiz, tMs);
  hizYaz(hiz);
  if (a.sapti && GERCEK && hedef && tMs - sonYenidenMs > 15000) { goster(a); yenidenRota(lat, lon, tMs); return; }
  goster(a);
  if (a.vardi) { varildi = true; const v = ses.varis(tMs); if (v) izleme.anonslar.push(v); bitir(); return; }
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
  $("varisYazi").textContent = `Vardınız${hedef ? ` · ${hedef.ad}` : ""}`; $("varis").hidden = false; surusUstuGizle();
  setTimeout(() => { $("varis").hidden = true; mod = "rotalar"; surus = null; harita.easeTo({ pitch: 0, duration: 400 }); rotaSec(rota); sigdir(); ekranGoster(); }, 5000);
}
function surusUstuGizle() { $("surusCubuk").hidden = true; $("hiz").hidden = true; $("odakla").hidden = true; $("yigin").hidden = true; }
let zamanlayici = null, izId = null, sonOrnekMs = 0;
function benzetim() {
  // Örnek iz: rota boyunca sabit hız; sanal saat her adımda 1 sn ilerler (hizlandir ile gerçek aralık kısalır).
  izleme.kaynak = "benzetim";
  const hiz = Number(param.get("hiz")) || 14, hizlandir = Number(param.get("hizlandir")) || 1;
  const toplam = uzunluk(rota.nokta);
  let yol = 0, t = performance.now();
  zamanlayici = setInterval(() => {
    t += 1000; yol = Math.min(toplam, yol + hiz);
    const p = rotadaKes(rota.nokta, yol).nokta;
    ornek(p[0], p[1], 5, yol >= toplam ? 0 : hiz, t);
  }, 1000 / hizlandir);
}
// Ekranı açık tut (Wake Lock): yalnız sürüşte ve ayar açıksa.
let kilit = null;
async function ekranKilit(ac) {
  try { if (ac && ayar.ekranAcik && "wakeLock" in navigator) kilit = await navigator.wakeLock.request("screen"); else { await kilit?.release(); kilit = null; } } catch { /* izin/Pil tasarrufu: sürüş etkilenmez */ }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && surus && !varildi) ekranKilit(true); });
$("basla").onclick = () => {
  ses.kilitAc(); // iOS: konuşma yalnız dokunuştan sonra açılır
  surusKur(); baslangicOzeti();
  mod = "surus"; sayfa = null; $("varis").hidden = true; ekranGoster();
  $("manevra").hidden = true; $("serit").hidden = true; $("ilerI").style.width = "0"; $("ilerOk").style.left = "0"; $("hizDeger").textContent = "–";
  harita.easeTo({ zoom: Math.max(harita.getZoom(), 16), pitch: 50, duration: 600 });
  takipDegistir(true); ekranKilit(true);
  if (param.has("benzetim") || !("geolocation" in navigator)) { benzetim(); return; }
  izleme.kaynak = "konum";
  izId = navigator.geolocation.watchPosition(
    (p) => { sonOrnekMs = performance.now(); ornek(p.coords.latitude, p.coords.longitude, p.coords.accuracy ?? 0, p.coords.speed ?? NaN, sonOrnekMs); },
    () => { navigator.geolocation.clearWatch(izId); izId = null; durum("Konum yok: örnek iz benzetimi."); benzetim(); },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  // GPS boşluğu (tünel): her saniye yalnız gösterim için tahmin (anons üretmez).
  zamanlayici = setInterval(() => {
    if (!surus || varildi || performance.now() - sonOrnekMs < 2500) return;
    const a = surus.tahmin(performance.now());
    if (a.ilerlemeM > (izleme.ani?.ilerlemeM ?? 0)) goster(a);
  }, 1000);
};

// --- Harita kontrolleri (sağ yığın) ---
$("pusula").onclick = () => harita.easeTo({ bearing: 0, pitch: 0, duration: 300 });
$("yakinlas").onclick = () => harita.zoomIn(); $("uzaklas").onclick = () => harita.zoomOut();
$("konumum").onclick = async () => {
  try { const k = await konumAl(); harita.getSource("arac")?.setData(nokta(k)); harita.flyTo({ center: [k[1], k[0]], zoom: Math.max(harita.getZoom(), 15), duration: 600 }); } catch (err) { durum(err.message); }
};

// --- Çipler: Ev / İş / Geçmiş ---
function yereGit(y) { if (y) hedefSec(y); else sekmeAc("yerler"); }
$("cipEv").onclick = () => yereGit(yerler.ev); $("cipIs").onclick = () => yereGit(yerler.is); $("cipGecmis").onclick = () => sekmeAc("yerler");
$("cipOrnek").onclick = () => { rota = ORNEK_ROTALAR[0]; rotalariGoster(ORNEK_ROTALAR, "Karaköy (örnek)"); };

// --- Sekmeler ve sayfalar ---
const SEKMELER = [["harita", "Harita"], ["yerler", "Yerler"], ["profil", "Profil"], ["ayarlar", "Ayarlar"]];
function sekmeCiz() {
  const akt = sayfa || "harita";
  $("sekme").innerHTML = SEKMELER.map(([k, a]) => `<button class="sk-b" data-sekme="${k}"${k === akt ? ' aria-current="page"' : ""}><span class="sk-k"><svg viewBox="0 0 24 24" aria-hidden="true">${sekmeSimge(k)}</svg></span><span class="sk-e">${a}</span></button>`).join("");
}
function sekmeAc(k) { sayfa = k === "harita" ? null : k; if (k !== "ayarlar") ayarAlt = null; yerMenu = -1; if (mod !== "acilis") { mod = "acilis"; } ekranGoster(); sayfaCiz(); if (k === "ayarlar" || k === "profil") bilgiYukle(); }
async function bilgiYukle() {
  try { const k = (await caches.keys()).find((x) => x.startsWith("sapak-")); bilgi.surum = k ? k.slice(6) : null; } catch { bilgi.surum = null; }
  try { const s = await navigator.storage?.estimate?.(); bilgi.onbellekMB = s?.usage != null ? Math.round(s.usage / 1048576) : null; } catch { bilgi.onbellekMB = null; }
  sayfaCiz();
}
function sayfaCiz() {
  if (!sayfa) return;
  const kutu = $(`sayfa-${sayfa}`).firstElementChild, y = kutu.scrollTop;
  kutu.innerHTML = sayfa === "yerler" ? yerlerHtml(yerler, new Date(), yerMenu)
    : sayfa === "profil" ? profilHtml(profil, ist, yerler, ayAnahtari(new Date()))
    : ayarlarHtml(ayar, ayarAlt, { ...bilgi, wakeLock: "wakeLock" in navigator, sonSayisi: yerler.son.length });
  kutu.scrollTop = y;
}
function ekranGoster() {
  const s = !!sayfa && mod === "acilis", ac = mod === "acilis" && !s, ro = mod === "rotalar", su = mod === "surus";
  ["yerler", "profil", "ayarlar"].forEach((k) => { $(`sayfa-${k}`).hidden = sayfa !== k || !s; });
  $("arama").hidden = !ac; $("cipler").hidden = !ac; $("sonuc").hidden = !ac;
  $("hedef").hidden = !ro; $("rotaPaneli").hidden = !ro; $("surusCubuk").hidden = !su;
  $("yigin").hidden = s || !(ac || ro || su);
  ["pusula", "konumum", "yakin"].forEach((id) => { $(id).hidden = su; });
  $("sekme").hidden = !(ac || s); $("sekme").dataset.aktif = sayfa || "harita"; sekmeCiz();
  $("hiz").hidden = !(su && ayar.hizGoster); if (!su) $("odakla").hidden = true;
  $("cipOrnek").hidden = GERCEK;
  balonlariYenile(); altHesapla();
}
// Atıf (lisans gereği görünür) alttaki en üst panelin üstünde kalır; hız rozeti ve Odakla sürüş çubuğunun üstüne oturur.
function altHesapla() {
  const H = innerHeight, tepeler = ["rotaPaneli", "surusCubuk", "cipler", "sekme"].map($).filter((n) => !n.hidden).map((n) => n.getBoundingClientRect().top).filter((t) => t > 0);
  document.documentElement.style.setProperty("--alt-h", tepeler.length ? `${Math.round(H - Math.min(...tepeler) + 8)}px` : "0px");
  const sc = $("surusCubuk"); if (!sc.hidden) document.documentElement.style.setProperty("--ust-bar", `${Math.round(H - sc.getBoundingClientRect().top)}px`);
}
const ro = new ResizeObserver(altHesapla); ["rotaPaneli", "surusCubuk"].forEach((k) => ro.observe($(k))); addEventListener("resize", altHesapla);

// --- Ayarlar: her seçenek gerçekten bağlı ---
const DEGER = { mod: ["car", "pedestrian", "bicycle"], alt: [1, 2, 3], ses: ["ac", "uyari", "kapali"], tema: ["sistem", "acik", "koyu"], takipS: [5, 10, 0] };
function ayarUygula(k) {
  kaydet();
  if (k === "tema") temaUygula();
  if (k === "bina3b") { bina3bAc(harita, ayar.bina3b); sahneMerkez = null; }
  if (k === "ses" || k === "erken") { ses.ayrintiDegistir(ayrintiDuzeyi(ayar)); ses.acik = ayar.ses !== "kapali"; if (!ses.acik) ses.ss?.cancel(); sesTusYaz(); }
  if (k === "duzey") ses.duzey = ayar.duzey / 100;
  if (k === "hiz") ses.hiz = ayar.hiz;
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
  if (!sayfa) return;
  if ((h = c("[data-sekme]"))) return sekmeAc(h.dataset.sekme);
  if ((h = c(".salter[data-k]:not(:disabled)"))) { ayar[h.dataset.k] = !ayar[h.dataset.k]; return ayarUygula(h.dataset.k); }
  if ((h = c(".seg button[data-k]:not(:disabled)"))) { const k = h.dataset.k; ayar[k] = DEGER[k][Number(h.dataset.i)]; if (k === "mod") aktifMod = ayar.mod; return ayarUygula(k); }
  if ((h = c("[data-adim]:not(:disabled)"))) { const [k, d] = h.dataset.adim.split(":"), mn = k === "hiz" ? 0.7 : 0, mx = k === "hiz" ? 1.4 : 100; ayar[k] = Math.round(Math.min(mx, Math.max(mn, ayar[k] + Number(d))) * 10) / 10; return ayarUygula(k); }
  if ((h = c("[data-git]"))) { ayarAlt = h.dataset.git; return sayfaCiz(); }
  if (c("[data-geri]")) { ayarAlt = null; return sayfaCiz(); }
  if ((h = c("[data-islem]"))) return islem(h.dataset.islem);
  if ((h = c("[data-yer]"))) { const k = h.dataset.yer, y = k === "ev" ? yerler.ev : k === "is" ? yerler.is : yerler.son[Number(k.split(":")[1])]; return y ? hedefSec(y) : durum(`${k === "ev" ? "Ev" : "İş"} için önce son gidilenlerden birini seç (⋯ menüsü).`); }
  if ((h = c("[data-menu]"))) { const i = Number(h.dataset.menu); yerMenu = yerMenu === i ? -1 : i; return sayfaCiz(); }
  if ((h = c("[data-eylem]"))) {
    const [a, i] = h.dataset.eylem.split(":"), y = yerler.son[Number(i)]; if (!y) return;
    if (a === "ev" || a === "is") { yerler[a] = { ad: y.ad, lat: y.lat, lon: y.lon }; yaz(ls, `sapak.${a}`, yerler[a]); } else { yerler.son = yerler.son.filter((_, j) => j !== Number(i)); yaz(ls, "sapak.son", yerler.son); }
    yerMenu = -1; return sayfaCiz();
  }
});
async function islem(ad) {
  if (ad === "sil" && confirm("Son gidilenler silinsin mi? Geri alınamaz.")) { yerler.son = []; yaz(ls, "sapak.son", []); }
  else if (ad === "onbellek" && confirm("Önbellek temizlensin mi? Uygulama yeniden yüklenir.")) { try { await Promise.all((await caches.keys()).filter((k) => k.startsWith("sapak-")).map((k) => caches.delete(k))); } catch { /* önbellek yok */ } location.reload(); return; }
  else if (ad === "guncelle") {
    bilgi.guncelleme = "Denetleniyor…"; sayfaCiz();
    try { const k = await navigator.serviceWorker?.getRegistration(); if (!k) bilgi.guncelleme = "Çevrimdışı kabuk kayıtlı değil"; else { await k.update(); bilgi.guncelleme = "Denetlendi · yeni sürüm varsa yüklenir"; } } catch { bilgi.guncelleme = "Bağlantı yok · yeniden dene"; }
  } else if (ad === "lisans") bilgi.lisansAcik = !bilgi.lisansAcik;
  else if (ad === "kimlik") { const a = prompt("Adın", profil.ad); if (a != null) { profil.ad = a.trim().slice(0, 40); const r = prompt("Araç adı (ör. Beyaz Clio)", profil.arac); if (r != null) profil.arac = r.trim().slice(0, 40); yaz(ls, "sapak.profil", profil); } }
  sayfaCiz(); if (ad === "sil") bilgiYukle();
}

$("ara").disabled = !GERCEK; if (!GERCEK) $("ara").placeholder = "Örnek mod · arama kapalı";
sistemKoyu.addEventListener("change", temaUygula);
temaUygula();
if (GERCEK) { mod = "acilis"; $("basla").disabled = true; } else { mod = "rotalar"; liste = ORNEK_ROTALAR; $("hedefAd").textContent = "Karaköy (örnek)"; balonlariYenile(); rotaPaneliYaz(); }
// Açılış: izin önceden verildiyse (soru çıkarmadan) konuma 3B sokak görünümüyle gel; izin yoksa sabit merkezde kal, "konumum" düğmesi sorar.
if (GERCEK) (navigator.permissions?.query({ name: "geolocation" }) ?? Promise.reject()).then((d) => d.state === "granted" && konumAl()).then((k) => { if (k && mod === "acilis") { harita.getSource("arac")?.setData(nokta(k)); harita.jumpTo({ center: [k[1], k[0]], zoom: 16, pitch: 45 }); } }).catch(() => {});
ekranGoster();
// test/kıyas bağlantıları (yalnız bu sayfa): ?sekme=yerler|profil|ayarlar[-alt], ?baslat=1 (sürüşü başlat)
if (param.get("sekme")) { const [k, alt] = param.get("sekme").split("-"); ayarAlt = alt || null; sekmeAc(k); }
if (param.has("baslat") && !$("basla").disabled) $("basla").click();

// --- Service worker: çevrimdışı kabuk; yeni sürüm devralınca sayfa bir kez yenilenir ---
if ("serviceWorker" in navigator) {
  const ilkKontrol = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then((k) => {
    izleme.swKayitli = true;
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") k.update(); });
  }).catch(() => { /* hata.js unhandledrejection değil: kayıt başarısızsa çevrimdışı kabuk yok, uygulama çalışır */ });
  let yenilendi = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (ilkKontrol && !yenilendi && !surus) { yenilendi = true; location.reload(); } });
}
