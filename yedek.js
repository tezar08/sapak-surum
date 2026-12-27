// Yedek: kullanıcının kendi kayıtları (yerler, ayarlar, geçmiş, istatistik) tek JSON dosyasında. Dosya telefonda kalır, hiçbir yere gönderilmez.
// Yüklerken yalnız bilinen anahtarlar ve doğru biçimli kayıtlar alınır; bozuk dosya eldeki veriye dokunmaz. DOM yok, birim testli.
import { gecmisTemiz } from "./akilli.js";
import { ARACLAR, RENKLER } from "./arac.js";
import { VARSAYILAN, YER_SIMGE } from "./depo.js";
const nesne = (x) => !!x && typeof x === "object" && !Array.isArray(x), sayi = Number.isFinite;
const yer = (y) => (nesne(y) && typeof y.ad === "string" && y.ad && sayi(y.lat) && sayi(y.lon) && Math.abs(y.lat) <= 90 && Math.abs(y.lon) <= 180
  ? { ad: y.ad.slice(0, 120), lat: y.lat, lon: y.lon, ...(sayi(y.t) ? { t: y.t } : {}), ...(typeof y.adr === "string" ? { adr: y.adr.slice(0, 120) } : {}), ...(YER_SIMGE.includes(y.simge) ? { simge: y.simge } : {}), ...(["yol", "otopark"].includes(y.tur) ? { tur: y.tur, kat: Math.max(-9, Math.min(9, Math.trunc(y.kat) || 0)) } : {}) } : null);
const yerler = (n) => (l) => (Array.isArray(l) ? l.map(yer).filter(Boolean).slice(0, n) : null);
const km = (o) => nesne(o) && sayi(o.km) && sayi(o.surus);
const SECENEK = { sinirPay: [0, 5, 10], arac: ARACLAR.map((x) => x[0]), aracRenk: RENKLER.map((x) => x[0]), mod: ["car", "pedestrian", "bicycle"], alt: [1, 2, 3], ses: ["ac", "uyari", "kapali"], sesKisi: ["kadin", "erkek"], tema: ["sistem", "acik", "koyu"], takipS: [5, 10, 0], yon: ["surus", "kuzey"] };
const ayarUygun = (k, v) => k in VARSAYILAN && (SECENEK[k] ? SECENEK[k].includes(v) : k === "duzey" ? v >= 0 && v <= 100 : VARSAYILAN[k] == null ? v == null || (sayi(v) && v > 0 && v < 1000) : typeof v === typeof VARSAYILAN[k]);
const SUZ = {
  ev: yer, is: yer, park: yer, son: yerler(10), kayit: yerler(20), gecmis: (l) => (Array.isArray(l) ? gecmisTemiz(l).slice(-200) : null),
  ist: (o) => (km(o) ? { km: o.km, surus: o.surus, ay: Object.fromEntries(Object.entries(nesne(o.ay) ? o.ay : {}).filter(([k, v]) => /^\d{4}-\d{2}$/.test(k) && km(v))) } : null),
  profil: (o) => (nesne(o) ? { ad: String(o.ad ?? "").slice(0, 40), arac: String(o.arac ?? "").slice(0, 40) } : null),
  ayar: (o) => (nesne(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => ayarUygun(k, v))) : null),
};
export function yedekYaz(ls, t) {
  const veri = {}; for (const k of Object.keys(SUZ)) try { const x = SUZ[k](JSON.parse(ls.getItem(`sapak.${k}`))); if (x) veri[k] = x; } catch { /* bozuk kayıt yedeğe girmez */ }
  return JSON.stringify({ tur: "sapak-yedek", s: 1, t, veri });
}
/** Dosyayı yazar; yüklenen kayıt türü sayısı, yedek değilse null, telefonda yer kalmadıysa 0 (eski kayıtlar geri konur). */
export function yedekYukle(ls, metin) {
  let j; try { j = JSON.parse(metin); } catch { return null; }
  if (!nesne(j) || j.tur !== "sapak-yedek" || !nesne(j.veri)) return null;
  const al = Object.keys(SUZ).map((k) => [k, SUZ[k](j.veri[k])]).filter(([, v]) => v); if (!al.length) return null;
  const eski = al.map(([k]) => [k, ls.getItem(`sapak.${k}`)]);
  try { for (const [k, v] of al) ls.setItem(`sapak.${k}`, JSON.stringify(v)); return al.length; }
  catch { for (const [k] of eski) ls.removeItem(`sapak.${k}`); for (const [k, v] of eski) if (v != null) ls.setItem(`sapak.${k}`, v); return 0; }
}
