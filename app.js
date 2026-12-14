// Sapak PWA: tek sayfa. Sürüş kararı ortak Kotlin core'dan (window.core, PwaKopru.kt); burada yalnız ekran, konum ve ses.
import { hataDinle, hatalar } from "./hata.js";
import { ORNEK_ROTALAR } from "./veri.js";
import { Ses } from "./anons.js";
import { rotadaKes, uzunluk } from "./geo.js";
import { ARAC_URL } from "./ayar.js";
import { cizgiVeri, kullaniciJesti } from "./mantik.js";
import { rotalariCoz, sonuclariCoz } from "./tomtom.js";

const GERCEK = !!ARAC_URL; // araç adresi varsa gerçek yol verisi; yoksa örnek veri modu

hataDinle();
const $ = (id) => document.getElementById(id);
const param = new URLSearchParams(location.search);
const durum = (t) => { $("durum").textContent = t; };
const izleme = { haritaHazir: false, rotaCizildi: false, rotaOge: -1, takip: true, ani: null, anonslar: [], kaynak: null, swKayitli: false, hatalar };
window.__sapak = izleme; // duman testinin okuduğu durum (konum/anahtar içermez)

// --- Tema: Sistem / Açık / Koyu (Android ayar.Tema aynası) ---
const TEMALAR = ["sistem", "acik", "koyu"], TEMA_AD = { sistem: "Sistem", acik: "Açık", koyu: "Koyu" };
const STIL = { acik: "https://tiles.openfreemap.org/styles/liberty", koyu: "https://tiles.openfreemap.org/styles/dark" };
const sistemKoyu = matchMedia("(prefers-color-scheme: dark)");
let temaSecim = localStorage.getItem("sapak.tema") || "sistem";
const etkinTema = () => (temaSecim === "sistem" ? (sistemKoyu.matches ? "koyu" : "acik") : temaSecim);
const renk = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
function temaUygula() {
  document.documentElement.dataset.tema = etkinTema();
  $("tema").textContent = `Tema: ${TEMA_AD[temaSecim]}`;
  if (harita && haritaStil !== etkinTema()) { haritaStil = etkinTema(); harita.setStyle(STIL[haritaStil]); }
}

// --- Harita (MapLibre GL JS + OpenFreeMap, anahtarsız) ---
let rota = GERCEK ? null : ORNEK_ROTALAR[0], surus = null, varildi = false;
let haritaStil = null, harita = null;
haritaStil = etkinTema();
document.documentElement.dataset.tema = haritaStil;
harita = new maplibregl.Map({ container: "harita", style: STIL[haritaStil], center: [29.017, 41.033], zoom: 13.5, attributionControl: { compact: true } });
function rotaYaz(nokta) { const v = cizgiVeri(nokta); izleme.rotaOge = v.features.length; harita.getSource("rota")?.setData(v); }
const nokta = ([la, lo]) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lo, la] } });
function katmanlar() {
  harita.addSource("rota", { type: "geojson", data: cizgiVeri(rota?.nokta) });
  harita.addLayer({ id: "rota-kenar", type: "line", source: "rota", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": renk("--vurgu-ust"), "line-width": 10 } });
  harita.addLayer({ id: "rota", type: "line", source: "rota", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": renk("--vurgu"), "line-width": 6 } });
  harita.addSource("arac", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  harita.addLayer({ id: "arac", type: "circle", source: "arac", paint: { "circle-radius": 9, "circle-color": renk("--vurgu"), "circle-stroke-width": 3, "circle-stroke-color": renk("--vurgu-ust") } });
  izleme.rotaCizildi = true; izleme.rotaOge = rota ? 1 : 0;
}
harita.on("style.load", katmanlar); // tema değişince stil yeniden yüklenir, katmanlar yeniden eklenir
harita.on("load", () => { izleme.haritaHazir = true; sigdir(); });
function sigdir() {
  if (!rota) return;
  const b = new maplibregl.LngLatBounds(); rota.nokta.forEach(([la, lo]) => b.extend([lo, la]));
  harita.fitBounds(b, { padding: { top: 120, bottom: 240, left: 40, right: 40 }, duration: 0 });
}
function rotaSec(r) {
  rota = r; surus = null; varildi = false;
  rotaYaz(rota.nokta);
  document.querySelectorAll("#rotalar button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.ad === r.ad)));
}
function rotalariGoster(liste) {
  $("rotalar").replaceChildren();
  liste.forEach((r) => {
    const b = document.createElement("button");
    b.className = "dugme"; b.role = "radio"; b.dataset.ad = r.ad;
    b.innerHTML = `<div class="y2"></div><div class="y3"></div>`;
    b.firstChild.textContent = r.ad;
    b.lastChild.textContent = `${Math.round(r.sureS / 60)} dk · ${(r.mesafeM / 1000).toFixed(1).replace(".", ",")} km${r.gecikmeS ? ` · trafik +${Math.round(r.gecikmeS / 60)} dk` : ""}`;
    b.onclick = () => rotaSec(r);
    $("rotalar").append(b);
  });
  rotaSec(liste[0]);
}
if (GERCEK) { // canlı mod: hedef seçilene dek rota çizilmez, başlat yok
  $("aramaKutu").hidden = false; $("basla").disabled = true; durum("Nereye gitmek istiyorsunuz?");
} else rotalariGoster(ORNEK_ROTALAR);

// --- Ayarlar (yerel, hesapsız): ayrıntı düzeyi, konuşma hızı, tema ---
const ayar = { ayrinti: localStorage.getItem("sapak.ayrinti") || "NORMAL", hiz: Number(localStorage.getItem("sapak.hiz")) || 1 };
$("ayrinti").value = ayar.ayrinti; $("hiz").value = ayar.hiz; $("hizYazi").textContent = `${ayar.hiz.toFixed(1).replace(".", ",")}x`;
$("ayarAc").onclick = () => { const ac = $("ayarlar").hidden; $("ayarlar").hidden = !ac; $("ayarAc").setAttribute("aria-expanded", String(ac)); };
$("ayrinti").onchange = () => { ayar.ayrinti = $("ayrinti").value; localStorage.setItem("sapak.ayrinti", ayar.ayrinti); ses.ayrintiDegistir(ayar.ayrinti); };
$("hiz").oninput = () => { ayar.hiz = Number($("hiz").value); localStorage.setItem("sapak.hiz", String(ayar.hiz)); ses.hiz = ayar.hiz; $("hizYazi").textContent = `${ayar.hiz.toFixed(1).replace(".", ",")}x`; };

// --- Araç (Cloudflare Worker): arama + rota. Anahtar PWA'da YOK; yanıt/konum diske yazılmaz, yalnız oturum belleği ---
async function aracGet(yol, sorgu) {
  const r = await fetch(`${ARAC_URL}${yol}?${new URLSearchParams(sorgu)}`, { cache: "no-store" });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).hata || "Harita hizmetine ulaşılamadı.");
  return r.json();
}
const aramaBellek = new Map(); // oturum içi önbellek (sayfa kapanınca gider)
let aramaZamani = null, aramaNo = 0, hedef = null, yenidenBekliyor = false, sonYenidenMs = -1e9;
function sonuclariYaz(liste) {
  $("sonuc").replaceChildren(...liste.map((s) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.className = "dugme"; b.innerHTML = `<div class="y2"></div><div class="y3"></div>`;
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
  } catch (e) { if (no === aramaNo) durum(e.message); }
}
function konumAl() {
  const k = param.get("konum"); // test/geliştirme: ?konum=lat,lon
  if (k) return Promise.resolve(k.split(",").map(Number));
  return new Promise((ok, red) => {
    if (!("geolocation" in navigator)) return red(new Error("Bu cihazda konum yok."));
    navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), () => red(new Error("Konum izni gerekli: başlangıç noktası bilinmiyor.")), { enableHighAccuracy: true, timeout: 10000 });
  });
}
const rotaIste = async (bas, h) => rotalariCoz(await aracGet("/route", { loc: `${bas[0].toFixed(5)},${bas[1].toFixed(5)}:${h.lat.toFixed(5)},${h.lon.toFixed(5)}`, maxAlternatives: 2 }));
async function hedefSec(h) {
  sonuclariYaz([]); $("ara").value = h.ad; hedef = h; durum("Rota hesaplanıyor…"); $("basla").disabled = true;
  try {
    const liste = await rotaIste(await konumAl(), h);
    rotalariGoster(liste); sigdir(); $("basla").disabled = false;
    durum(`${liste.length} rota bulundu.`);
  } catch (e) { durum(e.message); }
}

// --- Sürüş: core SurusIzleyici (Android Ekranlar.kt akışının aynası) ---
const ses = new Ses(ayar.ayrinti); ses.hiz = ayar.hiz;
function surusKur() {
  const sonra = rota.manevralar.slice(1);
  surus = new core.harita.core.PwaSurus(new Float64Array(rota.nokta.flat()), new Int32Array(sonra.map((x) => x.mesafeM)), sonra.map((x) => x.tur));
  varildi = false;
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
  } catch (e) { durum(e.message); } finally { yenidenBekliyor = false; }
}
let sonKonum = null;
const kameraTakip = () => harita.easeTo({ center: [sonKonum[1], sonKonum[0]], duration: 300 });
// Kullanıcı haritayı kaydırır/yakınlaştırır/döndürürse takip kapanır, "Odakla" çıkar; programatik kamera (originalEvent yok) sayılmaz.
function takipDegistir(acik) { izleme.takip = acik; $("odakla").hidden = acik || !surus; }
["dragstart", "zoomstart", "rotatestart", "pitchstart"].forEach((o) => harita.on(o, (e) => { if (surus && kullaniciJesti(e)) takipDegistir(false); }));
$("odakla").onclick = () => { takipDegistir(true); if (sonKonum) kameraTakip(); };
const OK = { sag: "→", sol: "←", duz: "↑", varis: "◎" };
function goster(a) {
  izleme.ani = { ilerlemeM: a.ilerlemeM, manevraIdx: a.manevraIdx, manevraKalanM: a.manevraKalanM, vardi: a.vardi, sapti: a.sapti };
  const m = rota.manevralar;
  const idx = a.manevraIdx < 0 ? Math.max(0, m.length - 2) : a.manevraIdx;
  const man = m[1 + idx];
  const kalan = Number.isFinite(a.manevraKalanM) ? Math.trunc(a.manevraKalanM) : man?.mesafeM ?? 0;
  if (man) {
    $("manevra").hidden = false; $("manevraOk").textContent = OK[man.tur] || "↑";
    $("manevraMesafe").textContent = kalan >= 1000 ? `${(kalan / 1000).toFixed(1).replace(".", ",")} km` : `${kalan} m`;
    $("manevraMetin").textContent = man.sokak;
  }
  const k = rotadaKes(rota.nokta, a.ilerlemeM); // geçilmiş rota kırpılır (Android G-logo-sapak)
  rotaYaz(k.kalan);
  harita.getSource("arac")?.setData(nokta(k.nokta));
  sonKonum = k.nokta; if (izleme.takip) kameraTakip();
  durum(a.sapti ? (GERCEK ? "Rotadan çıktınız. Rota yeniden hesaplanıyor…" : "Rotadan çıktınız. Canlı rota yok (örnek veri).") : `Kalan ${(a.kalanRotaM / 1000).toFixed(1).replace(".", ",")} km${a.zayif ? " · Konum zayıf" : ""}`);
}
function ornek(lat, lon, dog, hiz, tMs) {
  if (!surus || varildi || yenidenBekliyor) return;
  const a = surus.ornekle(lat, lon, dog, hiz, tMs);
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
  $("manevra").hidden = true; $("varis").hidden = false; $("odakla").hidden = true;
  clearInterval(zamanlayici); if (izId != null) navigator.geolocation.clearWatch(izId);
  setTimeout(() => { $("varis").hidden = true; $("alt").hidden = false; rotaSec(rota); sigdir(); }, 5000);
}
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
$("basla").onclick = () => {
  ses.kilitAc(); // iOS: konuşma yalnız dokunuştan sonra açılır
  surusKur(); baslangicOzeti();
  $("alt").hidden = true; $("varis").hidden = true; takipDegistir(true);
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

$("tema").onclick = () => { temaSecim = TEMALAR[(TEMALAR.indexOf(temaSecim) + 1) % 3]; localStorage.setItem("sapak.tema", temaSecim); temaUygula(); };
sistemKoyu.addEventListener("change", temaUygula);
temaUygula();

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

// Atıf görünür kalsın: alt panel görünürken onun üstüne çıkar.
const altH = () => document.documentElement.style.setProperty("--alt-h", $("alt").hidden ? "0px" : `${$("alt").offsetHeight + 16}px`);
new ResizeObserver(altH).observe($("alt"));
new MutationObserver(altH).observe($("alt"), { attributes: true, attributeFilter: ["hidden"] });
altH();
