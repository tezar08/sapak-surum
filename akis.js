// Sürüş akışı: araç ekranda sabit durur, yol altından akar. Saf hesap (harita ve DOM yok; birim testli: test/akis.test.mjs).
// İz: düz sayı dizisi [enlem, boylam, rota metresi, …]; rota metresi çekirdeğin ilerlemesiyle aynı eksendir, artarak gider.
import { mesafe, yon, aciFark } from "./geo.js";

const TAHMIN_S = 2.5, DIS_S = 1.2, TOPLA_S = 0.9, DON_S = 0.22, YAN_S = 0.35, ATLA_M = 60; // konum gecikince en çok bu kadar ileri yürütülür (rota dışında yön belirsiz: daha az); farklar bu sürelerde kapanır; daha büyük fark sıçrar
const sinir = (x, a, b) => Math.min(b, Math.max(a, x));

/** Rota çizgisinden iz (gerçek yol verisi yokken). */
export function izDuz(nokta) { const z = []; let m = 0; nokta.forEach((p, i) => { if (i) m += mesafe(nokta[i - 1], p); z.push(p[0], p[1], m); }); return z; }
/** İzin m metresindeki yer. */
export function izYer(z, m) {
  let a = 0, b = z.length / 3 - 1; while (b - a > 1) { const o = (a + b) >> 1; if (z[o * 3 + 2] <= m) a = o; else b = o; }
  const f = sinir((m - z[a * 3 + 2]) / ((z[b * 3 + 2] - z[a * 3 + 2]) || 1), 0, 1); return [z[a * 3] + (z[b * 3] - z[a * 3]) * f, z[a * 3 + 1] + (z[b * 3 + 1] - z[a * 3 + 1]) * f];
}
/** Gidiş yönü: 3 m geriden 13 m ileriye bakan kiriş; köşede dönüş aracın hareketiyle yayılır. */
export function izYon(z, m) { const son = z[z.length - 1], x = sinir(m, z[2] + 3, Math.max(z[2] + 3, son - 13)), a = izYer(z, x - 3), b = izYer(z, x + 13); return a[0] === b[0] && a[1] === b[1] ? NaN : yon(a, b); }
/** Araç kamerasının eğimi: dönüşe yaklaştıkça dikleşir, kolların ayrımı açılır (300 m 65° · 150 m 62° · 60 m 56°). */
export const egim = (m) => (!(m < 300) ? 65 : m > 150 ? 62 + (m - 150) / 50 : m > 60 ? 56 + (m - 60) / 15 : 56);
/**
 * Dönüşe yaklaşırken kameranın gidiş yönünden kaç derece saptırılacağı: dönüş noktası ve 40 m sonrası ekranın yanından taşmasın (yan pay 32 px). 300 m'den uzakta 0, 220 m'den itibaren tam.
 * iz + m: aracın yeri; sapakM: dönüşün rota metresi; mPx: araç hizasında 1 pikselin metresi; en, boy: ekran.
 */
export function bakisSapmasi(iz, m, sapakM, yer, yonA, egimA, mPx, en, boy) {
  const kalan = sapakM - m; if (!(kalan > 0 && kalan < 300) || !Number.isFinite(yonA)) return 0;
  const uzak = 1.5 * boy * mPx, sn = Math.sin(egimA * Math.PI / 180); let f = 0; // 1,5 × boy: MapLibre görüş açısında (36,87°) kameranın piksel uzaklığı
  for (const q of [sapakM + 40, sapakM]) { const p = izYer(iz, q), L = mesafe(yer, p), a = aciFark(yonA, yon(yer, p)); if (L < 1 || Math.abs(a) > 100) continue;
    const tasar = () => { const r = (a - f) * Math.PI / 180; return Math.abs(L * Math.sin(r)) > (en / 2 - 32) * mPx * (1 + Math.max(0, L * Math.cos(r)) * sn / uzak); };
    while (Math.abs(f) < 30 && tasar()) f += Math.sign(a - f) * 0.5; }
  return f * sinir((300 - kalan) / 80, 0, 1);
}

export class Akis {
  constructor() { this.rota(null); }
  /** Yeni rota (null: sürüş yok). İşaret olduğu yerden yumuşakça yeni ize geçer. */
  rota(nokta) { const son = this.yer && nokta ? { yer: this.yer, yon: this.yon } : { yer: null, yon: NaN }; Object.assign(this, son, { duz: nokta && izDuz(nokta), iz: null, m: null, m0: 0, v: 0, t0: null, kay: 0, dis: null, kaynak: null, ofs: [0, 0], tk: null }); }
  /** Rotadaki konum: m rota metresi, v m/sn, t ms. */
  ornek(m, v, t) { const once = this.m == null ? null : Math.max(this.m, this.ilerle(t)); this.kay = once == null || Math.abs(once - m) > ATLA_M ? 0 : once - m; if (!this.kay) this.m = null; Object.assign(this, { m0: m, v: v > 0 ? v : 0, t0: t, dis: null }); }
  ilerle(t) { const g = Math.max(0, t - this.t0) / 1000; return this.m0 + this.v * Math.min(TAHMIN_S, g) + this.kay * Math.exp(-g / TOPLA_S); }
  /** Rota dışındaki gerçek konum; yon bilinmiyorsa son yön korunur. */
  disari(yer, yon, v, t) { Object.assign(this, { dis: { yer, yon: Number.isFinite(yon) ? yon : this.yon, v: v > 0 ? v : 0 }, t0: t, m: null, kaynak: null }); }
  /** t anında işaretin yeri ve yönü; değişen: önceki kareye göre görünür hareket var mı. */
  kare(t) {
    if (this.t0 == null || !this.duz) return null;
    const dt = this.tk == null ? 0 : sinir((t - this.tk) / 1000, 0, 0.25), D = this.dis; this.tk = t;
    let p, y, kaynak;
    if (D) { const r = D.yon * Math.PI / 180, L = Number.isFinite(r) ? D.v * Math.min(DIS_S, Math.max(0, t - this.t0) / 1000) : 0; kaynak = "dis"; y = D.yon; p = [D.yer[0] + L * Math.cos(r || 0) / 111320, D.yer[1] + L * Math.sin(r || 0) / (111320 * Math.cos(D.yer[0] * Math.PI / 180))]; }
    else { const h = this.ilerle(t); this.m = this.m == null ? h : Math.max(this.m, h); // geri kaymaz
      kaynak = this.iz && this.m >= this.iz[2] && this.m <= this.iz[this.iz.length - 1] ? "iz" : "duz"; const z = this[kaynak]; p = izYer(z, this.m); y = izYon(z, this.m); }
    if (this.yer && this.kaynak !== kaynak) { const o = [this.yer[0] - p[0], this.yer[1] - p[1]]; this.ofs = mesafe(this.yer, p) < ATLA_M ? o : [0, 0]; } // iz değişince sıçramaz
    this.kaynak = kaynak; const f = Math.exp(-dt / YAN_S); this.ofs = [this.ofs[0] * f, this.ofs[1] * f];
    const yer = [p[0] + this.ofs[0], p[1] + this.ofs[1]], d = Number.isFinite(y) ? aciFark(this.yon, y) : 0, yeni = !Number.isFinite(this.yon) ? (Number.isFinite(y) ? y : 0) : (this.yon + d * (1 - Math.exp(-dt / DON_S)) + 360) % 360;
    const degisti = !this.yer || Math.abs(yer[0] - this.yer[0]) + Math.abs(yer[1] - this.yer[1]) > 2e-8 || Math.abs(aciFark(this.yon, yeni)) > 0.02; this.yer = yer; this.yon = yeni;
    return { yer, yon: yeni, m: this.m, degisti };
  }
}
