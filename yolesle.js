// Rotayı gerçek yola oturtma köprüsü: kararı ortak çekirdek verir (core RotaOturtma.kt); burada yalnız diziler hazırlanır, sonuç yol.js'in rota biçimine çevrilir.
import { yerel } from "./yol.js";

/** yollar: yollariAc çıktısı, parca: [[enlem, boylam], …]. Dönüş: sırayla { id, bas, bit } ve yola oturmayan yerlerde { p: [[enlem, boylam], …] }; hiçbir yola oturmuyorsa null. */
export function esle(yollar, parca, core = globalThis.core?.harita?.core) {
  if (!core?.pwaRotaOturt || !yollar.length || parca.length < 2) return null;
  const h = yollar.map((y) => y.ham), tek = (i) => Int32Array.from(h, (r) => r[i]), boy = (i) => Int32Array.from(h, (r) => r[i].length), duz = (i) => Int32Array.from(h.flatMap((r) => r[i]));
  const s = core.pwaRotaOturt(Float64Array.from(parca.flat()), tek(0), tek(1), tek(2), boy(14), duz(14), boy(13), duz(13)), l = [];
  for (let i = 0; i < s.length; i += 7) l.push({ id: s[i], bas: s[i + 1], bit: s[i + 2], ra: s[i + 3], rb: s[i + 4] }); // ra..rb: rotanın nokta sıraları
  if (!l.some((x) => x.id)) return null;
  // Boşluk: iki yanındaki yolun ucundan ucuna, arada rotanın kendi çizgisi.
  const yol = new Map(yollar.map((y) => [y.id, y])), uc = (x, son) => { const n = yol.get(x.id).n[son ? x.bit : x.bas]; return [n[0], n[1]]; }, Y = yerel(...parca[0]), p = parca.map(Y.ileri), k = [0];
  for (let i = 1; i < p.length; i++) k.push(k[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const yeri = (q, { ra, rb }) => { const [x, y] = Y.ileri(q); let en = Infinity, m = 0; // yalnız boşluğun kendi aralığında aranır: rota aynı yerden iki kez geçebilir
    for (let i = Math.min(ra, p.length - 2), son = Math.max(rb - 1, i); i <= son; i++) { const vx = p[i + 1][0] - p[i][0], vy = p[i + 1][1] - p[i][1], t = Math.min(1, Math.max(0, ((x - p[i][0]) * vx + (y - p[i][1]) * vy) / (vx * vx + vy * vy || 1))), d = Math.hypot(p[i][0] + vx * t - x, p[i][1] + vy * t - y); if (d < en) { en = d; m = k[i] + (k[i + 1] - k[i]) * t; } }
    return m; };
  const c = [];
  l.forEach((x, i) => {
    if (x.id) { c.push({ id: x.id, bas: x.bas, bit: x.bit }); return; } const o = l[i - 1], g = l[i + 1], a = o ? uc(o, true) : parca[0], b = g ? uc(g, false) : parca.at(-1), ma = o ? yeri(a, x) : 0, mb = g ? yeri(b, x) : k.at(-1);
    if (mb - ma > 3) c.push({ p: [a, ...parca.filter((_, j) => k[j] > ma + 2 && k[j] < mb - 2), b] });
  });
  return c;
}
