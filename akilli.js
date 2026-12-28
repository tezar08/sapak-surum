// Alışkanlık: tamamlanan araç sürüşlerinden "bu saatte buradan genelde nereye gidersin". Yalnız bu telefonda (sapak.gecmis), en çok GECMIS_SAYI kayıt;
// iz yok, başlangıç ~100 m'ye yuvarlanır. Emin değilse null. Çekirdekteki HedefTahmini kullanılmadı: JS'e 1 MB saat dilimi verisi getiriyor. DOM yok, birim testli.
import { mesafe } from "./geo.js";
export const GECMIS_SAYI = 200, YAKIN_M = 400, BAS_M = 500, PENCERE_SAAT = 1.5, EN_AZ = 3, PAY = 0.6;
const yuv = (x) => Math.round(x * 1000) / 1000, sayi = Number.isFinite, anahtar = (h) => yuv(h[0]) + "," + yuv(h[1]);
const gecerli = (k) => !!k && sayi(k.t) && [k.b, k.h].every((p) => Array.isArray(p) && sayi(p[0]) && sayi(p[1])) && typeof k.ad === "string" && !!k.ad;
export const gecmisTemiz = (l) => (Array.isArray(l) ? l.filter(gecerli) : []);
/** Tamamlanan sürüşü ekler (t = çıkış anı ms, bas = [enlem, boylam], sn = gerçek süre, ong = rota hizmetinin süresi). Başladığı yerde biten sürüş alışkanlık değildir. */
export function gecmisEkle(liste, { t, bas, hedef, sn, ong }) {
  const l = gecmisTemiz(liste), k = { t, b: bas && [yuv(bas[0]), yuv(bas[1])], h: hedef && [hedef.lat, hedef.lon], ad: String(hedef?.ad ?? "").slice(0, 120), sn: Math.round(sn), ong: Math.round(ong) };
  return gecerli(k) && mesafe(k.b, k.h) > YAKIN_M ? [...l, k].slice(-GECMIS_SAYI) : l;
}
/** Aynı gün tipi (hafta içi/sonu), saat farkı ≤ PENCERE_SAAT ve başlangıç ≤ BAS_M olan sürüşlerden en az EN_AZ kez ve en az PAY oranında gidilen hedef { ad, lat, lon }; yoksa ya da zaten oradaysan null. Saat telefonun saatidir. */
export function bilinenHedef(liste, simdi, konum) {
  if (!konum) return null; const n = new Date(simdi), sonu = (d) => d.getDay() % 6 === 0, saat = (d) => d.getHours() + d.getMinutes() / 60;
  const l = gecmisTemiz(liste).filter((k) => { const d = new Date(k.t), f = Math.abs(saat(d) - saat(n)); return k.t < simdi && sonu(d) === sonu(n) && Math.min(f, 24 - f) <= PENCERE_SAAT && mesafe(k.b, konum) <= BAS_M; });
  const oy = new Map(); for (const k of l) oy.set(anahtar(k.h), [...(oy.get(anahtar(k.h)) ?? []), k]); const en = [...oy.values()].sort((a, b) => b.length - a.length)[0];
  if (!en || en.length < EN_AZ || en.length / l.length < PAY) return null; const k = en.at(-1); return mesafe(konum, k.h) > YAKIN_M ? { ad: k.ad, lat: k.h[0], lon: k.h[1] } : null;
}

/** Yazmadan tahmin: geçmişteki hedeflerden şimdi gidilmesi en olası n yer { ad, lat, lon }. Puan: gün tipi, saat yakınlığı, buradan çıkılmış olması, tazelik. Bulunduğun yer önerilmez. */
export function siradakiler(liste, simdi, konum, n = 3) {
  const s = new Date(simdi), sonu = (d) => d.getDay() % 6 === 0, saat = (d) => d.getHours() + d.getMinutes() / 60, oy = new Map();
  for (const k of gecmisTemiz(liste)) {
    if (konum && mesafe(konum, k.h) <= YAKIN_M) continue; const d = new Date(k.t), f = Math.abs(saat(d) - saat(s)), fark = Math.min(f, 24 - f), a = anahtar(k.h);
    const p = (sonu(d) === sonu(s) ? 1 : 0.4) * (0.15 + Math.exp(-(fark * fark) / 4)) * (konum && mesafe(k.b, konum) <= BAS_M ? 2 : 1) * Math.exp(-Math.max(0, simdi - k.t) / (45 * 86400000));
    oy.set(a, { p: (oy.get(a)?.p ?? 0) + p, k });
  }
  return [...oy.values()].sort((a, b) => b.p - a.p).slice(0, n).map(({ k }) => ({ ad: k.ad, lat: k.h[0], lon: k.h[1] }));
}

// Sürüşte daha hızlı yol: arada bir aynı hedefe taze rota sorulur; yalnız şimdiki yolun taze süresi de biliniyorsa karşılaştırılır (tahmin kıyaslanmaz).
export const HIZLI = { araMs: 8 * 60000, enAzKalanM: 3000, donuseM: 600, kazancS: 300, pay: 0.1, enM: 60, payM: 150 };
const KX = 111320, uzakM = (p, a, b) => { const k = Math.cos((p[0] * Math.PI) / 180), x = (q) => [(q[1] - p[1]) * KX * k, (q[0] - p[0]) * KX], [ax, ay] = x(a), [bx, by] = x(b), dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + t * dx, ay + t * dy); };
/** a'nın noktalarının ne kadarı (0..1) b çizgisinin enM yakınında; ~200 m'de bir örnek. */
export function ortusme(a, b, enM = HIZLI.enM) {
  let n = 0, i = 0, yol = Infinity; const ara = yakinAra(b, enM); a.forEach((p, k) => { if (k) yol += mesafe(a[k - 1], p); if (yol < 200) return; yol = 0; n++; if (ara(p)) i++; }); return n ? i / n : 0;
}
/** Nokta b çizgisine enM'den yakın mı? Son bulunan parçadan sürdürür, enlemi uzak parçayı hesaplamadan geçer (uzun rotada ekran donmasın). */
function yakinAra(b, enM) {
  let son = 1; const e = (enM * 1.1) / KX;
  return (p) => { for (let s = 0; s < b.length - 1; s++) { const j = 1 + ((son - 1 + s) % (b.length - 1)), u = b[j - 1][0], v = b[j][0]; if ((u < p[0] - e && v < p[0] - e) || (u > p[0] + e && v > p[0] + e)) continue; if (uzakM(p, b[j - 1], b[j]) <= enM) { son = j; return true; } } return false; };
}
/** a'nın başından, b'den ayrıldığı noktaya kadar metre. */
function ayrimaKadar(a, b, enM = HIZLI.enM) { const ara = yakinAra(b, enM); let m = 0; for (let k = 1; k < a.length; k++) { if (!ara(a[k])) return m; m += mesafe(a[k - 1], a[k]); } return m; }
/** Taze rotalar içinde şu an gidilen yol (%90 örtüşme) ya da undefined. */
export const ayniYol = (taze, kalan) => (kalan.length < 2 ? undefined : (taze ?? []).find((r) => r.nokta?.length > 1 && r.sureS > 0 && ortusme(kalan, r.nokta) >= 0.9 && ortusme(r.nokta, kalan) >= 0.9));
/** Taze rotalardan önerilecek { rota, dk } ya da null: şimdiki yol listede bulunur (%90 örtüşme), en hızlısı ondan farklıdır ve kazanç hem 5 dk'yı hem %10'u aşar. kalan: şimdiki rotanın önümüzdeki noktaları. */
export function hizliYol(taze, kalan) {
  const aday = (taze ?? []).filter((r) => r.nokta?.length > 1 && r.sureS > 0); if (aday.length < 2 || kalan.length < 2) return null;
  const simdiki = ayniYol(aday, kalan), en = aday.reduce((a, r) => (r.sureS < a.sureS ? r : a)); if (!simdiki || en === simdiki) return null;
  const k = simdiki.sureS - en.sureS; return k >= HIZLI.kazancS && k >= simdiki.sureS * HIZLI.pay ? { rota: en, dk: Math.round(k / 60), ayrimM: ayrimaKadar(en.nokta, kalan) } : null;
}
