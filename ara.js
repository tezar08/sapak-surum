// Arama mantığı (saf, DOM yok; birim testli): kategori eşleme, kuş uçuşu mesafe/yön, sıralama, yarıçap, çember.
// Yanıt diske yazılmaz; burada yalnız bellekteki ham yanıttan gösterim satırı üretilir.
import { mesafe, yon } from "./geo.js";
import { sonuclariCoz } from "./tomtom.js";
import { e } from "./sayfalar.js";

/** Hızlı kategoriler (TomTom categorySet kimlikleri Worker /yakin ile aynı; Otopark açık 7369 + kapalı 7313). */
export const KATEGORILER = [
  { id: "akaryakit", ad: "Akaryakıt", aile: "arac", tt: [7311] },
  { id: "otopark", ad: "Otopark", aile: "arac", tt: [7369, 7313] },
  { id: "sarj", ad: "Şarj", aile: "arac", tt: [7309] },
  { id: "yemek", ad: "Yemek", aile: "yeme", tt: [7315] },
  { id: "kafe", ad: "Kafe", aile: "yeme", tt: [9376] },
  { id: "market", ad: "Market", aile: "alisveris", tt: [7332] },
  { id: "eczane", ad: "Eczane", aile: "saglik", tt: [7326] },
  { id: "atm", ad: "ATM", aile: "hizmet", tt: [7397] },
];
export const katBul = (id) => KATEGORILER.find((k) => k.id === id);
/** Simge adı → renk ailesi (glif sprite'ındaki k-<ad> ile aynı adlar; KATEGORI-ESLEME). */
export const AILE = { kalp: "saglik", yildiz: "yeme", spor: "ulasim", akaryakit: "arac", otopark: "arac", sarj: "arac", servis: "arac", durak: "ulasim", tren: "ulasim", iskele: "ulasim", havalimani: "ulasim", yemek: "yeme", kafe: "yeme", market: "alisveris", avm: "alisveris", hastane: "saglik", eczane: "saglik", banka: "hizmet", atm: "hizmet", okul: "hizmet", ibadet: "hizmet", otel: "hizmet", resmi: "hizmet", park: "doga", sahil: "doga", konut: "yer", adres: "yer", sokak: "yer", bolge: "yer", yer: "yer" };
const SINIF = { PETROL_STATION: "akaryakit", ELECTRIC_VEHICLE_STATION: "sarj", OPEN_PARKING_AREA: "otopark", PARKING_GARAGE: "otopark", RESTAURANT: "yemek", CAFE_PUB: "kafe", PHARMACY: "eczane", ATM: "atm", MARKET: "market", SHOPPING_CENTER: "avm",
  HOSPITAL_POLYCLINIC: "hastane", BANK: "banka", SCHOOL: "okul", COLLEGE_UNIVERSITY: "okul", PLACE_OF_WORSHIP: "ibadet", HOTEL_MOTEL: "otel", GOVERNMENT_OFFICE: "resmi", CITY_HALL: "resmi", COURT_HOUSE: "resmi",
  FERRY_TERMINAL: "iskele", RAILWAY_STATION: "tren", AIRPORT: "havalimani", PUBLIC_TRANSPORT_STOP: "durak", PARK_RECREATION_AREA: "park", BEACH: "sahil", REPAIR_SHOP: "servis" };

/** TomTom sonucu → simge adı: önce kategori kimliği (alt kategoriler önek), sonra sınıf kodu, sonra sonuç türü (cadde/bölge/adres), yoksa genel yer. */
export function kategoriEsle(r) {
  for (const c of r?.poi?.categorySet ?? []) { const k = KATEGORILER.find((x) => x.tt.some((t) => String(c.id).startsWith(String(t)))); if (k) return k.id; }
  for (const c of r?.poi?.classifications ?? []) if (SINIF[c.code]) return SINIF[c.code];
  if (r?.poi) return "yer";
  return { Street: "sokak", "Cross Street": "sokak", Geography: "bolge" }[r?.type] ?? "adres";
}

/** Konumdan (lat,lon) yere kuş uçuşu metre + pusula yönü (derece, kuzey 0). Konum yoksa ikisi null. */
export function konumaGore(konum, lat, lon) {
  if (!konum) return { m: null, yon: null };
  const a = [konum[0], konum[1]], b = [lat, lon];
  return { m: Math.round(mesafe(a, b)), yon: Math.round(yon(a, b)) };
}
/** Ham yanıt → satırlar {ad, adres, lat, lon, kat, aile, m, yon}; konum varsa mesafeye göre (kararlı) sıralı, yoksa TomTom sırası. */
export function yerleriCoz(j, konum) {
  const ham = (j?.results ?? []).filter((r) => r.position);
  const l = sonuclariCoz(j).map((s, i) => { const kat = kategoriEsle(ham[i]); return { ad: s.ad, adres: s.ayrinti, lat: s.lat, lon: s.lon, kat, aile: AILE[kat] ?? "yer", ...konumaGore(konum, s.lat, s.lon) }; });
  return konum ? l.map((x, i) => [x, i]).sort((a, b) => a[0].m - b[0].m || a[1] - b[1]).map((x) => x[0]) : l;
}
/** "850 m" / "1,2 km" / "14 km". */
export const kmYaz = (m) => (m == null ? "–" : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: m < 10000 ? 1 : 0 }).format(m / 1000)} km`);
const HARF = { ı: "i", İ: "i", I: "i", ş: "s", Ş: "s", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ö: "o", Ö: "o", ç: "c", Ç: "c", â: "a", Â: "a", î: "i", Î: "i", û: "u", Û: "u" };
/** Harf harf sadeleştirir, uzunluk değişmez (vurgulama aynı yeri gösterir): "İstiklâl Cd." → "istiklal cd ". */
export const sade = (s) => String(s ?? "").replace(/[^a-z0-9]/g, (c) => HARF[c] ?? (/[A-Z]/.test(c) ? c.toLowerCase() : c.length === 1 && /\p{L}/u.test(c) ? c : " "));
/** Yazılan her sözün addaki yeri kalın (HTML-güvenli; söz başında aranır, Türkçe harf farkı sayılmaz). */
export function vurgula(ad, q) {
  const a = " " + sade(ad), kalin = new Uint8Array(ad.length); if (a.length !== ad.length + 1) return e(ad);
  for (const k of sade(q).split(" ").filter(Boolean)) { const i = a.indexOf(" " + k); if (i >= 0) kalin.fill(1, i, i + k.length); }
  let h = ""; for (let i = 0; i < ad.length;) { let j = i; while (j < ad.length && kalin[j] === kalin[i]) j++; const p = e(ad.slice(i, j)); h += kalin[i] ? `<b>${p}</b>` : p; i = j; } return h;
}
/** Yakın arama yarıçapları (Worker /yakin en çok 30 km). */
export const YARICAP = [5000, 15000, 30000];
export const sonrakiYaricap = (r) => YARICAP[YARICAP.indexOf(r) + 1] ?? null;
const R_DUNYA = 6371008.8, RAD = Math.PI / 180;
/** Merkez (lat,lon) çevresinde r metrelik çember çokgeni (GeoJSON, lon-lat). */
export function daire(lat, lon, r, n = 64) {
  const ring = Array.from({ length: n + 1 }, (_, i) => { const a = (i % n) * 2 * Math.PI / n, dl = (r / R_DUNYA) * Math.cos(a) / RAD, dn = (r / R_DUNYA) * Math.sin(a) / (RAD * Math.cos(lat * RAD)); return [lon + dn, lat + dl]; });
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}
/** Çemberin sınır kutusu [[bat,güney],[doğu,kuzey]]: harita bu kutuya sığdırılırsa ekrandaki ölçek gerçek yarıçapla tutarlı olur. */
export function daireSinir(lat, lon, r) {
  const dl = (r / R_DUNYA) / RAD, dn = dl / Math.cos(lat * RAD);
  return [[lon - dn, lat - dl], [lon + dn, lat + dl]];
}

/** Yapıştırılan koordinat ya da harita bağlantısı → { lat, lon }; değilse null. Kısa bağlantı (maps.app.goo.gl) açılmadan çözülemez. */
export function koordinatCoz(metin) {
  let s = String(metin ?? "").trim(); try { s = decodeURIComponent(s); } catch { /* bozuk kaçış: olduğu gibi */ }
  const S = "(-?\\d{1,3}[.,]\\d{3,})", al = (re, ters) => { const m = re.exec(s); if (!m) return null; const [a, b] = [m[1], m[2]].map((x) => Number(x.replace(",", "."))); return ters ? [b, a] : [a, b]; };
  const p = al(new RegExp(`!3d${S}!4d${S}`)) ?? al(new RegExp(`mlat=${S}&mlon=${S}`)) ?? (/yandex/i.test(s) ? al(new RegExp(`[?&]ll=${S},${S}`), true) : null) ?? al(new RegExp(`(?:[?&](?:q|ll|query|daddr|destination)=|geo:|@)${S},${S}`)) ?? al(new RegExp(`^${S}(?:\\s*,\\s*|\\s+|;\\s*)${S}$`));
  return p && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 ? { lat: p[0], lon: p[1] } : null;
}
