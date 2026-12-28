// Sürüş penceresi: rotanın araç çevresindeki parçasını gerçek yola oturtur, yüzeyi ve aracın izini üretir. Saf hesap (ağ, harita ve DOM yok; birim testli: test/yol.test.mjs).
import { agKur, haliKur, yuzey, halideOk, OK_M } from "./yol.js";
import { mesafe } from "./geo.js";
import { levhaTuru } from "./levha.js";

export const GERI_M = 300, ILERI_M = 1100, MERKEZ_M = 300, CEVRE_M = 1000, CIZ_M = 650; // rota parçası, pencere ortasının araca uzaklığı, yolların alındığı ve çizildiği yarıçap
const KARO = 40; // derece başına karo (tools/yolveri/YUZEY.md)
const sinir = (x, a, b) => Math.min(b, Math.max(a, x));

/** Rota çizgisinde baştan uzaklıklar. */
export const kumul = (n) => { const k = [0]; for (let i = 1; i < n.length; i++) k.push(k[i - 1] + mesafe(n[i - 1], n[i])); return k; };
/** m metresindeki yer. */
export function rotaYer(n, k, m) { let a = 0, b = n.length - 1; if (m <= 0) return n[0]; if (m >= k[b]) return n[b]; while (b - a > 1) { const o = (a + b) >> 1; if (k[o] <= m) a = o; else b = o; } const f = (m - k[a]) / ((k[b] - k[a]) || 1); return [n[a][0] + (n[b][0] - n[a][0]) * f, n[a][1] + (n[b][1] - n[a][1]) * f]; }
/** Çizginin [a, b] metreleri arası, uçları tam yerinde. */
export function rotaParca(n, k, a, b) { const l = [rotaYer(n, k, a)]; for (let i = 0; i < n.length; i++) if (k[i] > a + 0.5 && k[i] < b - 0.5) l.push(n[i]); l.push(rotaYer(n, k, b)); return l; }
/** Bir yerin çevresindeki karo adları. */
export function karolar([la, lo], r = CEVRE_M) { const dy = r / 111320, dx = dy / Math.cos(la * Math.PI / 180), l = []; for (let y = Math.floor((la - dy) * KARO); y <= Math.floor((la + dy) * KARO); y++) for (let x = Math.floor((lo - dx) * KARO); x <= Math.floor((lo + dx) * KARO); x++) l.push(`${y}_${x}`); return l; }
/** Rota boyunca gereken bütün karolar, araca yakından uzağa. */
export function rotaKarolari(n, k) { const s = new Set(); for (let m = 0; m <= k.at(-1) + 500; m += 500) for (const a of karolar(rotaYer(n, k, m))) s.add(a); return [...s]; }

/** Yolun merkeze en kısa uzaklığı r'den küçük mü (uzun düz parçada köşeler uzak olabilir). */
function yakinMi(y, [la, lo], r) {
  const kx = 111320 * Math.cos(la * Math.PI / 180); let ax = 0, ay = 0;
  for (let i = 0; i < y.n.length; i++) { const bx = (y.n[i][1] - lo) * kx, by = (y.n[i][0] - la) * 111320; if (Math.hypot(bx, by) < r) return true;
    if (i) { const vx = bx - ax, vy = by - ay, t = sinir(-(ax * vx + ay * vy) / (vx * vx + vy * vy || 1), 0, 1); if (Math.hypot(ax + vx * t, ay + vy * t) < r) return true; } ax = bx; ay = by; }
  return false;
}
/** Halı örneklerini rota metresine bağlar: her örneğe rota çizgisindeki en yakın yer, yalnız ileri. Dönüş: { iz: düz [enlem, boylam, m, …] (akis.js), levha: [[m, tür]] (yol türünün değiştiği yerler) }. */
function izKur(hali, Y, parca, bas, son) {
  const p = parca.map(Y.ileri), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const z = [], levha = [], olcek = (son - bas) / (s.at(-1) || 1); let i = 0, m = 0, sx = hali[0].s;
  for (const x of hali) { const uc = m + x.s - sx + 40; let en = Infinity, q = m, ei = i; sx = x.s;
    for (let j = i; j + 1 < p.length && s[j] <= uc; j++) { const vx = p[j + 1][0] - p[j][0], vy = p[j + 1][1] - p[j][1], t = sinir(((x.p[0] - p[j][0]) * vx + (x.p[1] - p[j][1]) * vy) / (vx * vx + vy * vy || 1), 0, 1), r = s[j] + (s[j + 1] - s[j]) * t, d = Math.hypot(p[j][0] + vx * t - x.p[0], p[j][1] + vy * t - x.p[1]);
      if (r >= m && r <= uc && d < en - 0.01) { en = d; q = r; ei = j; } }
    x.m = bas + q * olcek; if (z.length && q - m < 0.05) continue; i = ei; m = q; const [lo, la] = Y.geri(x.p); z.push(la, lo, bas + m * olcek); const tur = x.y && levhaTuru(x.y.sinif); if (tur && tur !== levha.at(-1)?.[1]) levha.push([bas + m * olcek, tur]); }
  return { iz: z, levha };
}

/** Bir pencere. yollar: çevredeki yol nesneleri; nokta/k: rota çizgisi ve kumul'u; m: aracın rota metresi; man: [{ m, seritler }]; yogun: [{ bas, son, d }] trafik, rota metresiyle; esle(yollar, parca) → haliKur'un rota dizisi ya da null; okYer: önceki pencerenin sabit oku.
 *  Dönüş: { alan, dikme (GeoJSON), iz, bas, son, okYer, yol (oturan yol oranı 0..1) } */
export function pencereKur({ yollar, nokta, k, m, man = [], yogun = [], esle, okYer = null }) {
  const L = k.at(-1), bas = Math.max(0, m - GERI_M), son = Math.min(L, m + ILERI_M), merkez = rotaYer(nokta, k, Math.min(L, m + MERKEZ_M)), parca = rotaParca(nokta, k, bas, son);
  const cevre = yollar.filter((y) => yakinMi(y, merkez, CEVRE_M)), rota = (cevre.length && esle(cevre, parca)) || [{ p: parca }];
  const serit = man.filter((x) => x.m > bas && x.m < son && x.seritler?.length > 1 && x.seritler.some((s) => s.izlenen)).map((x) => ({ yer: rotaYer(nokta, k, x.m), n: x.seritler.length, ilk: x.seritler.findIndex((s) => s.izlenen), son: x.seritler.findLastIndex((s) => s.izlenen) }));
  const A = agKur(cevre, ...merkez), hali = haliKur(A, rota, serit); if (hali.length < 2) return null;
  let faz = OK_M / 2; if (okYer) { const q = A.Y.ileri(okYer); let en = 40; for (const x of hali) { const d = Math.hypot(x.p[0] - q[0], x.p[1] - q[1]); if (d < en) { en = d; faz = x.s + (q[0] - x.p[0]) * x.d[0] + (q[1] - x.p[1]) * x.d[1]; } } } // oklar pencere değişince yerinde kalır
  const iz = izKur(hali, A.Y, parca, bas, son), Mp = A.Y.ileri(merkez), ok = halideOk(hali, faz).reduce((e, o) => { const d = Math.hypot(o[1][0] - Mp[0], o[1][1] - Mp[1]); return d < e.d ? { d, p: o[1] } : e; }, { d: Infinity, p: null }).p;
  for (const x of hali) x.yogun = yogun.reduce((e, t) => (x.m >= t.bas && x.m < t.son && t.d > e ? t.d : e), 0);
  const oturan = hali.filter((x) => x.y).length / hali.length;
  return { ...yuzey(A, hali, { yer: merkez, r: CIZ_M }, faz), ...iz, bas, son, okYer: ok && A.Y.geri(ok).reverse(), yol: oturan };
}
