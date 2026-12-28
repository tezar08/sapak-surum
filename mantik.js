// Saf mantık (DOM/harita yok; birim testlenir).
/** Rota çizgisi GeoJSON'u. Rota yoksa (canlı mod, hedef seçilmedi) boş koleksiyon: hiçbir şey çizilmez. */
export const cizgiVeri = (nokta) => nokta && nokta.length >= 2
  ? { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: nokta.map(([la, lo]) => [lo, la]) } }] }
  : { type: "FeatureCollection", features: [] };
/** MapLibre kamera olayı kullanıcıdan mı? Programatik easeTo/fitBounds olaylarında originalEvent yoktur. */
export const kullaniciJesti = (e) => !!(e && e.originalEvent);
/** Birden çok rota çizgisi (gri alternatifler). Boş/kısa listeler atlanır. */
export const cokCizgiVeri = (listeler) => ({ type: "FeatureCollection", features: listeler.filter((n) => n && n.length >= 2).map((n) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: n.map(([la, lo]) => [lo, la]) } })) });

/** Rota üstündeki yoğunluk: [{ r, m, alt }] (r = trafik bölümleri olan rota, m = geçilmiş metre) → düzeyli çizgiler. Geçilen kısım kesilir. */
export function yogunCizgi(liste, mesafe) {
  const f = [];
  for (const { r, m = 0, alt = false } of liste) {
    if (!r?.trafik?.length) continue; const n = r.nokta, kum = (r.kum ??= kumulatif(n, mesafe));
    for (const t of r.trafik) {
      const son = Math.min(t.son, n.length - 1); if (!(t.duzey >= 1) || kum[son] <= m || t.bas >= son) continue; let i = t.bas; const c = [];
      if (kum[i] < m) { while (kum[i + 1] <= m) i++; const o = (m - kum[i]) / (kum[i + 1] - kum[i]); c.push([n[i][1] + (n[i + 1][1] - n[i][1]) * o, n[i][0] + (n[i + 1][0] - n[i][0]) * o]); i++; }
      for (; i <= son; i++) c.push([n[i][1], n[i][0]]);
      f.push({ type: "Feature", properties: { d: Math.min(3, t.duzey), alt }, geometry: { type: "LineString", coordinates: c } });
    }
  }
  return { type: "FeatureCollection", features: f };
}

/** Rotanın yoğun bölümleri rota metresiyle: [{ bas, son, d }] (sürüşteki yol halısı için). kay: taze yanıtın sorulduğu rota metresi. */
export function yogunMetre(r, mesafe, kay = 0) {
  if (!r?.trafik?.length) return []; const k = (r.kum ??= kumulatif(r.nokta, mesafe));
  return r.trafik.filter((t) => t.duzey >= 1).map((t) => ({ bas: kay + k[t.bas], son: kay + k[Math.min(t.son, k.length - 1)], d: Math.min(3, t.duzey) })).filter((t) => t.son > t.bas);
}

// --- Hız sınırı (TomTom SPEED_LIMIT bölümleri, rota nokta indeksine göre) ---
export const SINIR_UYARI_MS = 30000; // sesli uyarı en çok 30 sn'de bir
/** Rotanın nokta dizisine göre kümülatif mesafe (m): kum[i] = i. noktaya kadar. */
export const kumulatif = (nokta, mesafe) => { const k = [0]; for (let i = 1; i < nokta.length; i++) k.push(k[i - 1] + mesafe(nokta[i - 1], nokta[i])); return k; };
/** Rota başından m metredeki son geçilmiş nokta indeksi. */
export const noktaIndeksi = (kum, m) => { let i = 0; while (i + 1 < kum.length && kum[i + 1] <= m) i++; return i; };
/** idx noktasındaki sınır (km/sa) ya da veri yoksa null. Ardışık bölümler sınır noktasını paylaşabilir: o noktadan sonrası sonraki bölümündür (son eşleşen kazanır). sinirlar: [{bas, son, kmh}] */
export const gecerliSinir = (sinirlar, idx) => (sinirlar ?? []).findLast((b) => idx >= b.bas && idx <= b.son)?.kmh ?? null;
export const asimMi = (hizKmh, sinir, pay = 0) => Number.isFinite(hizKmh) && sinir != null && hizKmh > sinir + pay;
export const uyariZamani = (sonMs, simdiMs) => sonMs == null || simdiMs - sonMs >= SINIR_UYARI_MS;

// --- Konum doğruluk halkası: metre → zoom 0'daki piksel yarıçapı (512 px karo); harita her zoomda 2^z ile katlar ---
export const ZAYIF_KONUM_M = 50;
export const metrePiksel0 = (m, lat) => m / (78271.517 * Math.cos((lat * Math.PI) / 180));

// --- Gün doğumu/batımı (NOAA basit formül, kütüphanesiz). Kutup gecesi/gündüzü: dogus=batis=null, gece bayrağı ---
const RAD = Math.PI / 180;
export function gunesSaatleri(tarih, lat, lon) {
  const gun0 = Math.floor((tarih.getTime() + lon * 240000) / 86400000) * 86400000; // enlemdeki yerel güneş günü, UTC gece yarısı
  const d = new Date(gun0), n = Math.round((gun0 - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) + 1;
  const g = ((2 * Math.PI) / 365) * (n - 1 + (12 - 12) / 24);
  const denk = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const c = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(dec)) - Math.tan(lat * RAD) * Math.tan(dec);
  if (c > 1) return { dogus: null, batis: null, hepGece: true };
  if (c < -1) return { dogus: null, batis: null, hepGece: false };
  const ha = Math.acos(c) / RAD;
  return { dogus: new Date(gun0 + (720 - 4 * (lon + ha) - denk) * 60000), batis: new Date(gun0 + (720 - 4 * (lon - ha) - denk) * 60000) };
}
export function geceMi(tarih, lat, lon) {
  const s = gunesSaatleri(tarih, lat, lon);
  return s.dogus ? tarih < s.dogus || tarih >= s.batis : s.hepGece;
}

// --- Manevra kartı metni: sokak adı yoksa otoyol çıkışı levhası / çıkış no, varışta "Hedef" (anonsla aynı veri) ---
export const manevraMetni = (m) => m?.tur === "varis" ? "Hedef" : m?.sokak || (m?.levha ? `${m.cikisNo ? `Çıkış ${m.cikisNo} · ` : ""}${m.levha} yönüne` : m?.cikisNo ? `Çıkış ${m.cikisNo}` : m?.mesaj || "");

// --- Hız: coords.speed yoksa ardışık iki konumdan (m/s). ≥2 sn aralık; hareket konum doğruluğunun yarısını aşmıyorsa duruyor (0); 70 m/s üstü gürültü (NaN). ---
export const MIN_HIZ_ARALIK_MS = 2000;
export function konumdanHiz(once, simdi, mesafeFn) {
  if (!once || simdi.t - once.t < MIN_HIZ_ARALIK_MS) return NaN;
  const d = mesafeFn([once.lat, once.lon], [simdi.lat, simdi.lon]), v = d / ((simdi.t - once.t) / 1000);
  if (d <= Math.max(3, (simdi.dog ?? 0) / 2)) return 0;
  return v > 70 ? NaN : v;
}

// --- Rota seçenekleri alt sayfası (taslak A): satır verisi (biçimleme app.js'te) ---
export const MAX_SATIR = 3;
export const farkMetni = (dk) => (dk >= 1 ? `+${dk} dk` : "");
/** Yol adı: en uzun parçanın sokağı ("X üzerinden"); sokak adı yoksa boş. */
export function yolAdi(manevralar) {
  let en = 0, ad = "";
  (manevralar ?? []).forEach((m, i, a) => { const son = i + 1 < a.length ? a[i + 1].mesafeM : m.mesafeM; if (m.sokak && m.tur !== "varis" && son - m.mesafeM > en) { en = son - m.mesafeM; ad = m.sokak; } });
  return ad ? `${ad} üzerinden` : "";
}
/** En çok 3 satır; fark = en hızlıdan fazla dakika; çip yalnız birden çok rota varsa (tek rotada sahte karşılaştırma yok): En hızlı / Daha kısa; Ücretli yol/Feribot veri varsa. */
export function rotaSatirlari(liste) {
  const l = (liste ?? []).slice(0, MAX_SATIR), enHizli = Math.min(...l.map((r) => r.sureS)), enKisa = Math.min(...l.map((r) => r.mesafeM));
  const hizliIdx = l.findIndex((r) => r.sureS === enHizli), kisaIdx = l.findIndex((r) => r.mesafeM === enKisa);
  return l.map((r, i) => ({
    sureS: r.sureS, mesafeM: r.mesafeM, farkDk: Math.round((r.sureS - enHizli) / 60), yol: yolAdi(r.manevralar),
    cipler: [l.length > 1 && i === hizliIdx && "hizli", l.length > 1 && i === kisaIdx && kisaIdx !== hizliIdx && "kisa", r.ucretli && "ucretli", r.feribot && "feribot"].filter(Boolean),
  }));
}

/** Rotanın en uzun gidilen numaralı yolu ("O-3"); hiçbiri rotanın beşte birini tutmuyorsa boş. */
export function anaYol(r) {
  const top = new Map(); (r.manevralar ?? []).forEach((m, i, a) => { if (m.yolNo) top.set(m.yolNo, (top.get(m.yolNo) ?? 0) + Math.max(0, (a[i + 1]?.mesafeM ?? r.mesafeM) - m.mesafeM)); });
  const [no, m] = [...top].sort((a, b) => b[1] - a[1])[0] ?? []; return m >= r.mesafeM / 5 ? no : "";
}
/** Rota satırındaki yol şeridi: { yogun: [[bas, son, düzey]] } (yerler rota boyunun 0..1 oranı) ve tek neden: { tur: acik | yavas | yogun | calisma | kapali, dk, sokak }. kum: rota noktalarının birikimli metresi. */
export function rotaSeridi(r, kum) {
  const boy = kum.at(-1) || 1, yer = (i) => Math.min(1, (kum[Math.min(i, kum.length - 1)] ?? 0) / boy), olay = r.trafik ?? [];
  const yogun = olay.filter((t) => t.duzey >= 1).map((t) => [yer(t.bas), yer(t.son), t.duzey]);
  const onem = (t) => (t?.tur === "ROAD_CLOSURE" ? 2 : t?.tur === "ROAD_WORK" && !olay.some((o) => o.sn >= 120) ? 1 : 0), en = olay.reduce((a, t) => (onem(t) - onem(a) || t.sn - (a?.sn ?? -1)) > 0 ? t : a, null), dk = Math.round((en?.sn ?? 0) / 60);
  if (!en || (!/^ROAD_/.test(en.tur) && dk < 2)) return { yogun, neden: { tur: r.gecikmeS >= 180 || yogun.some((y) => y[2] >= 2) ? "yogun" : yogun.length ? "yavas" : "acik", dk: Math.round((r.gecikmeS ?? 0) / 60), sokak: "" } };
  const m0 = kum[Math.min(en.bas, kum.length - 1)] ?? 0, sokak = (r.manevralar ?? []).findLast((m) => m.sokak && m.mesafeM <= m0 + 30)?.sokak ?? "";
  return { yogun, neden: { tur: { ROAD_CLOSURE: "kapali", ROAD_WORK: "calisma" }[en.tur] ?? "yogun", dk, sokak } };
}
/** ad: satırın başlığındaki yol; aynı yol iki kez yazılmaz ("Yoğun +27 dk"). */
export const nedenMetni = ({ tur, dk, sokak: s }, ad = "", sokak = s && s === ad ? "" : s) => (tur === "acik" ? "Yol açık" : tur === "yavas" ? "Yer yer yavaş" : [{ yogun: "Yoğun", calisma: "Yol çalışması", kapali: "Kapalı yol" }[tur], sokak].filter(Boolean).join(": ") + (dk >= 1 ? ` +${dk} dk` : ""));

/** Yol maliyeti (TL): km × tüketim/100 × fiyat, tam sayıya yuvarlanır. Tüketim ya da fiyat boş/geçersizse null (gösterme). */
export const yolMaliyeti = (mesafeM, litre100, fiyat) => (litre100 > 0 && fiyat > 0 && mesafeM > 0 ? Math.round((mesafeM / 1000) * (litre100 / 100) * fiyat) : null);
/** Ayar kutusundaki "6,5" → 6.5; boş ya da aralık dışı → null (alan temizlenir). */
export const ayarSayi = (s, min, max) => { const n = Number(String(s ?? "").trim().replace(",", ".")); return String(s ?? "").trim() !== "" && n >= min && n <= max ? n : null; };
/** "Varış saati" → en geç çıkış: varış anından (tahmini trafikli) süre düşülür. Geçmişse null. */
export const cikisZamani = (varisMs, sureS, simdi) => { const c = varisMs - sureS * 1000; return c >= simdi - 60000 ? c : null; };
/** Worker departAt biçimi: Türkiye saati, ofsetli ISO (2026-12-15T08:00:00+03:00). */
export const departAtYaz = (ms) => new Date(ms + 3 * 3600000).toISOString().slice(0, 19) + "+03:00";
