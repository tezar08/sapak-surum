// Gerçek yol yüzeyi: OSM yol ekseni + şerit sayısından asfalt, kenar çizgisi, şerit çizgisi, ayrım burnu, yol oku ve rota halısı üretir (GeoJSON). Saf işlev: harita ve DOM yok.
// Yol: { id, s(ınıf), n: [[lat, lon, ortak düğüm | 0]], serit, ileri, geri, donus ("none|slight_right"), tek (1 | -1 | 0), kat, kopru, tunel, donel, levha }.
// Uydurma yok: şerit sayısı kayıtlı değilse şerit çizgisi çizilmez.
export const SINIF = ["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link"];
const SERIT_M = { motorway: 3.6, trunk: 3.5, primary: 3.3, secondary: 3.2, tertiary: 3.1 }; // bir şeridin genişliği
const YOL_M = { motorway: 10.8, trunk: 10.5, primary: 7, secondary: 7, tertiary: 6.4, unclassified: 6, residential: 5.6, living_street: 4.6, service: 3.8 }; // şerit sayısı yoksa kaplama genişliği (bağlantı 4,2)
const BANKET_M = { motorway: 1.4, trunk: 1.1, primary: 0.5, secondary: 0.4 }; // kenar çizgisinin dışındaki asfalt
const ADIM = 4, GENISLE_M = 60, DARAL_M = 35, ITME_M = 40, RAMPA_M = 24, CIZGI = 0.3, PAY = 0.42; // CIZGI: boyalı çizgi eni (gerçeği 0,15; telefonda görünsün diye iki katı), PAY: halının şerit kenarından içeri payı
// Boya sırası: hepsi tek dolgu katmanında, z = kat × 10 + geçiş. Aynı kattaki yüzeyler kavşakta birbirine karışır, üst kat alttakini örter.
const GECIS = { golge: -1, kenar: 0, asfalt: 1, cizgi: 2, ic: 3, serit: 4, burun: 4, halikenar: 4.8, hali: 5, tarama: 6, yon: 6, git: 8 };
const kok = (y) => y.sinif.replace("_link", ""), bagli = (y) => y.sinif.endsWith("_link"), buyuk = (y) => /^(motorway|trunk|primary|secondary)/.test(y.sinif), hizli = (y) => /^(motorway|trunk)/.test(y.sinif);
const yumusak = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const sayi = (x) => { const n = parseInt(x, 10); return n > 0 && n < 9 ? n : 0; };

/** Karo satırları → yol nesneleri (biçim: tools/yolveri/YUZEY.md). */
export function yollariAc(karo) {
  const m = (i) => (i < 0 ? "" : karo.m[i]);
  return karo.y.map((ham) => { const [id, sinif, tek, kat, bayrak, serit, ileri, geri, donus, donusGeri, levha, isim, no, dugum, nokta] = ham;
    const n = []; let la = 0, lo = 0; for (let i = 0; i < nokta.length; i += 2) { la += nokta[i]; lo += nokta[i + 1]; n.push([la / 1e6, lo / 1e6, 0]); }
    for (let i = 0; i < dugum.length; i += 2) n[dugum[i]][2] = dugum[i + 1];
    return { id, s: SINIF[sinif], tek, kat, kopru: !!(bayrak & 1), tunel: !!(bayrak & 2), donel: !!(bayrak & 4), serit, ileri, geri, donus: m(donus), donusGeri: m(donusGeri), levha: m(levha), isim: m(isim), no: m(no), n, ham };
  });
}
/** Enlem/boylam ↔ yerel metre (birkaç km içinde hata < 10 cm). */
export function yerel(lat0, lon0) {
  const ky = 111320, kx = 111320 * Math.cos(lat0 * Math.PI / 180);
  return { ileri: ([la, lo]) => [(lo - lon0) * kx, (la - lat0) * ky], geri: ([x, y]) => [+(lon0 + x / kx).toFixed(7), +(lat0 + y / ky).toFixed(7)] };
}
const fark = (a, b) => [b[0] - a[0], b[1] - a[1]], boy = (v) => Math.hypot(v[0], v[1]), birim = (v) => { const L = boy(v) || 1; return [v[0] / L, v[1] / L]; };
const aci = (u, v) => Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180 / Math.PI;
const ara = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Seyrek köşeli ekseni yumuşatır ve en çok ADIM metrede bir örnekler (Catmull-Rom; köşelerden geçer, sert dönüşü yuvarlamaz). once/sonra: komşu yolun noktası (ek yerinde kırık olmasın). Dönüş: { e: örnekler, sira: her noktanın örnek sırası }. */
export function eksen(p, once, sonra) {
  const e = [], sira = [], n = p.length, teget = (i) => {
    const a = p[i - 1] ?? once, b = p[i + 1] ?? sonra; if (!a || !b) return null; const u = birim(fark(a, p[i])), v = birim(fark(p[i], b));
    return aci(u, v) > 50 ? null : birim([u[0] + v[0], u[1] + v[1]]); };
  for (let i = 0; i + 1 < n; i++) {
    sira.push(e.length); const a = p[i], b = p[i + 1], L = boy(fark(a, b)); if (L < 0.05) continue;
    const d = birim(fark(a, b)), ta = teget(i) ?? d, tb = teget(i + 1) ?? d, k = Math.max(1, Math.ceil(L / ADIM));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, (t3 - 2 * t2 + t) * L, -2 * t3 + 3 * t2, (t3 - t2) * L]; e.push([h[0] * a[0] + h[1] * ta[0] + h[2] * b[0] + h[3] * tb[0], h[0] * a[1] + h[1] * ta[1] + h[2] * b[1] + h[3] * tb[1]]); }
  }
  sira.push(e.length); e.push(p[n - 1]); return { e, sira: sira.map((i) => Math.min(i, e.length - 1)) };
}
/** Her örnekte sağa bakan dik (birim) ve baştan uzaklık. */
function olcu(c, once, sonra) {
  const s = [0], dik = []; for (let i = 1; i < c.length; i++) s.push(s[i - 1] + boy(fark(c[i - 1], c[i])));
  for (let i = 0; i < c.length; i++) { const a = c[i - 1] ?? once ?? c[i], b = c[i + 1] ?? sonra ?? c[i], d = birim(fark(a, b)); dik.push([d[1], -d[0]]); }
  return { s, dik, L: s[s.length - 1] };
}
/** q noktasının c çizgisine en yakın yeri: { u: yanal uzaklık (sağ +), d: uzaklık, i, p }. */
function izdusum(c, q) {
  let e = { d: Infinity, u: 0, i: 0, p: c[0] };
  for (let i = 0; i + 1 < c.length; i++) { const a = c[i], v = fark(a, c[i + 1]), L2 = v[0] * v[0] + v[1] * v[1] || 1, w = fark(a, q), t = Math.min(1, Math.max(0, (w[0] * v[0] + w[1] * v[1]) / L2)), p = [a[0] + v[0] * t, a[1] + v[1] * t], d = boy(fark(p, q));
    if (d < e.d) e = { d, u: (v[1] * w[0] - v[0] * w[1]) / Math.sqrt(L2), i, p }; }
  return e;
}
/** Dönüş şeridi yazısı → her şerit sağa / sola gidiyor mu. */
const seritYon = (t) => (t ? t.split("|").map((x) => ({ sag: /right/.test(x), sol: /left/.test(x) })) : null);

/** Ağı kurar: her yola yumuşak eksen (e) + her örnekte yarım genişlik (h) ve banket (b). Çatal ve birleşmede kollar kendi şeridinden ayrılır. */
export function agKur(yollar, lat0, lon0) {
  const Y = yerel(lat0, lon0), ag = [], dug = new Map();
  for (const y0 of yollar) {
    if (y0.n.length < 2) continue;
    const y = y0.tek === -1 ? { ...y0, n: [...y0.n].reverse(), tek: 1 } : { ...y0 }; y.sinif = y0.s; y.p = y.n.map(Y.ileri); // y.s aşağıda baştan uzaklık dizisi olur
    y.ns = sayi(y.serit) || (bagli(y) ? 1 : 0); y.w = SERIT_M[kok(y)] ?? 3; // bağlantı yolunda kayıtsız = tek şerit genişliği
    y.g = y.ns ? Math.max(y.ns * y.w, bagli(y) ? 4.2 : 0) : YOL_M[kok(y)] ?? 4.5; y.b0 = bagli(y) ? 0.8 : BANKET_M[kok(y)] ?? 0.2; ag.push(y);
    y.n.forEach((n, i) => { if (!n[2]) return; const l = dug.get(n[2]) ?? dug.set(n[2], []).get(n[2]); l.push({ y, i, bas: i === 0, son: i === y.n.length - 1 }); });
  }
  // Ek yerinde ortak teğet: düğümdeki en düz komşunun bir sonraki noktası.
  const komsu = (y, son) => { const i = son ? y.p.length - 1 : 0, d = birim(fark(y.p[son ? i - 1 : 1], y.p[i])); let en = null, ea = 40;
    for (const k of dug.get(y.n[i][2]) ?? []) { if (k.y === y) continue; for (const j of [k.i - 1, k.i + 1]) { const q = k.y.p[j]; if (!q) continue; const a = aci(d, birim(fark(y.p[i], q))) + (bagli(k.y) !== bagli(y) ? 4 : 0); if (a < ea) { ea = a; en = q; } } }
    return en; };
  for (const y of ag) { const halka = y.n.length > 3 && y.n[0][2] && y.n[0][2] === y.n.at(-1)[2], once = halka ? y.p.at(-2) : komsu(y, false), sonra = halka ? y.p[1] : komsu(y, true); Object.assign(y, eksen(y.p, once, sonra)); Object.assign(y, olcu(y.e, once, sonra), { once, sonra }); y.h = y.e.map(() => y.g / 2); y.b = y.e.map(() => y.b0); }
  // Düğümde birbirinin devamı olan iki yol ucu: en düz çift (≤ 60°).
  const devam = (l) => { const uc = l.filter((k) => k.bas !== k.son).map((k) => { const n = k.y.p.length - 1; return { ...k, d: k.bas ? birim(fark(k.y.p[0], k.y.p[1])) : birim(fark(k.y.p[n], k.y.p[n - 1])) }; }); if (l.length === 2 && uc.length === 2) return uc;
    let en = null, ea = 60; uc.forEach((a, i) => uc.slice(i + 1).forEach((b) => { const x = 180 - aci(a.d, b.d) + (buyuk(a.y) === buyuk(b.y) ? 0 : 20); if (a.y !== b.y && x < ea) { ea = x; en = [a, b]; } })); return en; };
  const catal = [], cift = [];
  for (const [id, l] of dug) {
    if (l.length < 2) continue;
    const cik = l.filter((k) => k.bas && k.y.tek), gir = l.filter((k) => k.son && k.y.tek);
    if (l.length === 3 && cik.length === 2 && gir.length === 1 && catalKur(gir[0].y, cik.map((k) => k.y), false, id, catal)) continue;
    if (l.length === 3 && cik.length === 1 && gir.length === 2 && catalKur(cik[0].y, gir.map((k) => k.y), true, id, catal)) continue;
    const c = devam(l); if (c) cift.push(c);
  }
  // Aynı yolun devamı: genişlik değişince kayarak değişir. İki geçiş: kısa parçanın öbür ucu da komşusuna uysun.
  for (let g = 0; g < 2; g++) for (const c of cift) { const uc = c.map((k) => (k.bas ? 0 : k.y.h.length - 1)), dar = Math.min(...c.map((k, n) => k.y.h[uc[n]])), o = (c[0].y.b[uc[0]] + c[1].y.b[uc[1]]) / 2;
    for (const { y, bas } of c) y.s.forEach((s, i) => { const t = yumusak((bas ? s : y.L - s) / DARAL_M); y.h[i] = Math.min(y.h[i], dar + (y.g / 2 - dar) * t); y.b[i] = o + (y.b[i] - o) * t; }); }
  return { ag, dug, catal, Y };
}
/** g: ortak yol, kol: iki kol. ters = birleşme. Kollar düğümde ortak yolun kendi şeritlerinden, onun doğrultusunda çıkar ve ~60 m'de kendi eksenine oturur; eksenler henüz ayrılmamışsa yan yana durur (bağlantı yolu yana itilir, ana yol yerinde kalır). */
function catalKur(g, kol, ters, id, catal) {
  const gi = ters ? 0 : g.e.length - 1, N = g.e[gi], isr = ters ? -1 : 1, T = [-g.dik[gi][1] * isr, g.dik[gi][0] * isr], S = [T[1], -T[0]]; // T: çataldan uzaklaşan yön, S: onun sağı
  const dis = (y) => { const ix = y.e.map((_, i) => i); if (ters) ix.reverse(); return { y, ix, s: ix.map((i) => (ters ? y.L - y.s[i] : y.s[i])) }; }; // düğümden dışa sıralı
  const uz = (o, d) => birim(fark(N, o.y.e[o.ix[Math.max(1, o.s.findIndex((x) => x >= Math.min(d, o.y.L)))]])), yan = (o) => { const v = uz(o, 45); return v[0] * S[0] + v[1] * S[1]; };
  const [L, R] = kol.map(dis).sort((a, b) => yan(a) - yan(b)); if (aci(uz(L, 45), uz(R, 45)) > 75) return false; // kavşak dönüşü, çatal değil
  const yonler = !ters && seritYon(g.donus), nG = g.ns || Math.max(1, Math.round(g.g / g.w)), sagSay = yonler ? yonler.filter((x) => x.sag).length : 0, solSay = yonler ? yonler.filter((x) => x.sol).length : 0;
  let nR = sagSay || (solSay ? nG - solSay : Math.max(1, nG - (L.y.ns || 1))), nL = solSay || Math.max(1, nG - nR); nR = Math.max(1, Math.min(nR, R.y.ns || nR)); nL = Math.max(1, Math.min(nL, L.y.ns || nL)); // düğümde her kola giren şerit
  for (const [o, n, t] of [[R, nR, 1], [L, nL, -1]]) { const y = o.y, h0 = Math.min(y.g, n * g.w) / 2, u = t * (g.g / 2 - h0), W = Math.min(60, y.L * 0.7), P = [N[0] + S[0] * u, N[1] + S[1] * u];
    o.t = t; o.h = o.s.map((s, k) => Math.min(y.h[o.ix[k]], h0 + (y.g / 2 - h0) * yumusak(s / Math.min(GENISLE_M, W)))); o.q = o.s.map((s, k) => ara([P[0] + T[0] * s, P[1] + T[1] * s], y.e[o.ix[k]], yumusak(s / W))); }
  const pay = (a, b) => (bagli(a.y) === bagli(b.y) ? 0.5 : bagli(a.y) ? 1 : 0), it = [[R, L], [L, R]].map(([a, b]) => { const w = pay(a, b), l = b.q.slice(0, 80), { dik } = olcu(a.q); if (!w) return a.q; // binen kısım kadar yana; düğümde sıfırdan başlar, yol kenarı basamak yapmaz
    let u = a.q.map((p, k) => { if (a.s[k] > 220) return 0; const z = izdusum(l, p), en = a.h[k] + b.h[z.i]; return z.d > en ? 0 : (en - a.t * z.u) * yumusak(Math.min(a.s[k], a.y.L - a.s[k]) / ITME_M); }); // öbür uçta da sıfır: sonraki düğümde yerinde olsun
    for (let t = 0; t < 30; t++) u = u.map((x, k) => (k && k < u.length - 1 ? (u[k - 1] + 2 * x + u[k + 1]) / 4 : x));
    return a.q.map((p, k) => [p[0] + dik[k][0] * a.t * w * u[k], p[1] + dik[k][1] * a.t * w * u[k]]); });
  [R.q, L.q] = it;
  for (const o of [R, L]) { const y = o.y, n = o.q.length; let q = o.q;
    for (let t = 0; t < 12; t++) q = q.map((x, k) => (k < 1 || k > n - 2 || o.s[k] < 5 || o.s[k] > 240 ? x : [(q[k - 1][0] + 2 * x[0] + q[k + 1][0]) / 4, (q[k - 1][1] + 2 * x[1] + q[k + 1][1]) / 4]));
    const e = [], once = [q[0][0] - T[0] * 4, q[0][1] - T[1] * 4]; o.ix.forEach((i, k) => { e[i] = q[k]; y.h[i] = o.h[k]; y.b[i] = g.b0 + (y.b0 - g.b0) * yumusak(o.s[k] / GENISLE_M); });
    y.e = e; Object.assign(y, ters ? olcu(e, y.once, once) : olcu(e, once, y.sonra)); }
  return catal.push({ id, g, L: L.y, R: R.y, ters, nR, nL, nG, N });
}

/** Doğrultudan en çok 4 cm sapan noktaları atar. */
function seyrelt(p) {
  if (p.length < 3) return p; const kal = new Uint8Array(p.length), is = [[0, p.length - 1]]; kal[0] = kal[p.length - 1] = 1;
  while (is.length) { const [i, j] = is.pop(), v = fark(p[i], p[j]), L = boy(v) || 1; let m = 0.04, k = 0; for (let t = i + 1; t < j; t++) { const w = fark(p[i], p[t]), u = Math.abs(v[0] * w[1] - v[1] * w[0]) / L; if (u > m) { m = u; k = t; } } if (k) { kal[k] = 1; is.push([i, k], [k, j]); } }
  return p.filter((_, i) => kal[i]);
}
const ofset = (y, i, u) => [y.e[i][0] + y.dik[i][0] * u, y.e[i][1] + y.dik[i][1] * u];
/** Eksenin [i0, i1] arasında sol(i)..sag(i) ofsetleri arasındaki bant (halka). tas: uçlardan taşma (ek yerinde kıl payı boşluk kalmasın). */
function bant(y, sol, sag, i0 = 0, i1 = y.e.length - 1, tas = 0) {
  const a = [], b = [], it = (p, i, t) => [p[0] - y.dik[i][1] * t, p[1] + y.dik[i][0] * t], koy = (l, p, i) => { const q = l.at(-1); if (q && i < i1 && (p[1] - q[1]) * y.dik[i][0] - (p[0] - q[0]) * y.dik[i][1] < 0) return; l.push(p); }; // keskin virajın iç kenarı geri katlanıp çapak yapmasın
  for (let i = i0; i <= i1; i++) { const t = i === i0 ? -tas : i === i1 ? tas : 0; koy(a, it(ofset(y, i, sol(i)), i, t), i); koy(b, it(ofset(y, i, sag(i)), i, t), i); }
  const h = [...seyrelt(a), ...seyrelt(b.reverse())]; h.push(h[0]); return h;
}
/** Kırık çizgi boyunca w metre enli bant (boyalı çizgi). */
function kalin(p, w) { const { dik } = olcu(p), yan = (t) => p.map((q, i) => [q[0] + dik[i][0] * t, q[1] + dik[i][1] * t]), a = yan(-w / 2); return [...a, ...yan(w / 2).reverse(), a[0]]; }
// Yola boyalı şekiller, metre (x sağ, y ileri). Sol oklar sağın aynasıdır.
const OK = {
  through: [[[-0.2, -2.6], [-0.2, 0.7], [-0.75, 0.7], [0, 2.8], [0.75, 0.7], [0.2, 0.7], [0.2, -2.6]]],
  right: [[[-1, -2.6], [-1, 0.75], [-0.05, 0.75], [-0.05, 1.3], [1.35, 0.5], [-0.05, -0.3], [-0.05, 0.25], [-0.6, 0.25], [-0.6, -2.6]]],
  slight_right: [[[-0.85, -2.6], [-0.85, -0.1], [0.07, 1.32], [-0.4, 1.62], [1.1, 2.5], [0.95, 0.76], [0.47, 1.06], [-0.45, -0.36], [-0.45, -2.6]]],
  git: [[[-1.25, -1.1], [0, 0.7], [1.25, -1.1], [1.25, 0.1], [0, 1.9], [-1.25, 0.1]]],
};
OK.sharp_right = OK.right; OK.merge_to_right = OK.slight_right;
for (const [k, v] of Object.entries(OK)) if (k.includes("right")) OK[k.replace("right", "left")] = v.map((h) => h.map(([x, y]) => [-x, y]));
const damga = (sekil, p, d) => sekil.map((h) => { const r = h.map(([x, y]) => [p[0] + d[1] * x + d[0] * y, p[1] - d[0] * x + d[1] * y]); r.push(r[0]); return [r]; });

/** Halı kenarı metrede en çok KAY kadar yana kayar: yalnız daralarak yumuşar (şerit dışına taşmaz), yol değişince sürer, köşede yeniden başlar. */
const KAY = 0.07, TAS = 0.3; // TAS: eğri uğruna şerit payından (PAY) yenebilecek en çok
function kenarYumusat(l) {
  const bag = l.map((x, i) => { const a = l[i - 1]; if (!a) return null; const f = fark(a.p, x.p), ds = boy(f); return ds > 40 || aci(a.r, x.r) > 35 ? null : { d: ds * KAY, u: a.y === x.y ? 0 : f[0] * x.r[0] + f[1] * x.r[1] }; }); // u: iki yolun orta çizgisinin yan farkı
  for (let i = 1; i < l.length; i++) { const b = bag[i], a = l[i - 1], x = l[i]; if (b) { x.sag = Math.min(x.sag, a.sag - b.u + b.d); x.sol = Math.max(x.sol, a.sol - b.u - b.d); } }
  for (let i = l.length - 1; i > 0; i--) { const b = bag[i], a = l[i - 1], x = l[i]; if (b) { a.sag = Math.min(a.sag, x.sag + b.u + b.d); a.sol = Math.max(a.sol, x.sol + b.u - b.d); } }
  const sin = l.map((x) => [x.sol - TAS, x.sag + TAS]);
  for (let t = 0; t < 24; t++) { const e = l.map((x) => [x.sol, x.sag]); for (let i = 1; i < l.length - 1; i++) { const a = bag[i], b = bag[i + 1]; if (!a || !b) continue;
    l[i].sol = Math.max(sin[i][0], (e[i - 1][0] - a.u + 2 * e[i][0] + e[i + 1][0] + b.u) / 4); l[i].sag = Math.min(sin[i][1], (e[i - 1][1] - a.u + 2 * e[i][1] + e[i + 1][1] + b.u) / 4); } }
  for (const x of l) { const en = Math.min(x.w, 3) - PAY; if (x.sag - x.sol < en) { const o = (x.sag + x.sol) / 2; x.sol = o - en / 2; x.sag = o + en / 2; } }
}

/** Rota halısının orta çizgisi (araç işareti de bunun üstünde gider): her örnekte yer (p), yarım en (w), kat, rota uzaklığı (s), gidiş yönü (d). Çatala ve şerit bilgili dönüşe yaklaşınca yalnız geçerli şeritler kalır; köşeler yuvarlanır.
 *  rota: sırayla { id, bas, bit } (yolun nokta sıraları; bas > bit = ters yönde) ya da { p: [[lat, lon], …] } (yol verisi olmayan parça). serit: [{ yer: [lat, lon], n, ilk, son }] = o noktadaki dönüşte n şeritten ilk..son geçerli. */
export function haliKur({ ag, catal, Y }, rota, serit = []) {
  const yolu = new Map(ag.map((y) => [y.id, y])), parca = [], kisit = []; let s = 0;
  for (const r of rota) {
    const l = [];
    if (r.p) { const { e } = eksen(r.p.map(Y.ileri)), o = olcu(e); e.forEach((p, i) => l.push({ p, r: o.dik[i], sol: -1.6, sag: 1.6, kat: 0, s: s + o.s[i], w: 3.2 })); }
    else { const y = yolu.get(r.id); if (!y) continue; const a = y.sira[r.bas ?? 0], b = y.sira[r.bit ?? y.n.length - 1], t = a <= b ? 1 : -1, kendi = t > 0 ? sayi(y.ileri) || Math.ceil(y.ns / 2) : sayi(y.geri) || Math.floor(y.ns / 2);
      for (let i = a; i !== b + t; i += t) { const h = y.h[i]; l.push({ p: y.e[i], r: [y.dik[i][0] * t, y.dik[i][1] * t], sol: y.tek ? PAY - h : y.ns ? h - (2 * h * Math.max(1, kendi)) / y.ns + PAY / 2 : PAY / 2, sag: h - PAY, kat: y.kat, s: s + Math.abs(y.s[i] - y.s[a]), w: y.w, y, i, t }); } }
    if (l.length < 2) continue; s = l.at(-1).s;
    const o = parca.at(-1), c = o && catal.find((k) => !k.ters && k.g === o.at(-1).y && (k.R === l[0].y || k.L === l[0].y));
    if (c) kisit.push({ s: l[0].s, ...(c.R === l[0].y ? { sol: (c.nG - c.nR) * c.g.w, sag: 0 } : { sol: 0, sag: (c.nG - c.nL) * c.g.w }) });
    parca.push(l);
  }
  const hepsi = parca.flat();
  for (const k of serit) { const q = Y.ileri(k.yer); let en = null, ed = 30; for (const x of hepsi) { const d = boy(fark(x.p, q)); if (d < ed) { ed = d; en = x; } } if (!en || k.ilk > k.son) continue;
    const W = en.sag - en.sol, yeni = { s: en.s, sol: (W * k.ilk) / k.n, sag: (W * (k.n - 1 - k.son)) / k.n }, i = kisit.findIndex((o) => Math.abs(o.s - en.s) < 40); if (i < 0) kisit.push(yeni); } // çatalda OSM şeridi yola tam oturur; TomTom şeridi yalnız çatal olmayan dönüşte
  kisit.sort((a, b) => a.s - b.s);
  for (const x of hepsi) { const k = kisit.find((o) => o.s > x.s - 0.01), uzak = x.y && hizli(x.y) ? [450, 330] : [200, 130], f = k ? yumusak((uzak[0] - (k.s - x.s)) / (uzak[0] - uzak[1])) : 0;
    if (f) { const bosluk = Math.max(0, x.sag - x.sol - Math.min(x.w, 3) + PAY), t = Math.min(1, bosluk / Math.max(k.sol + k.sag, 0.01)) * f; x.sol += k.sol * t; x.sag -= k.sag * t; } }
  kenarYumusat(hepsi);
  // Parçaları birleştir: hafif ek yeri doğrudan, köşe yay ile
  const c = [], gir = (l) => { for (const x of l) { const u = (x.sol + x.sag) / 2; c.push({ p: [x.p[0] + x.r[0] * u, x.p[1] + x.r[1] * u], w: (x.sag - x.sol) / 2, kat: x.kat, y: x.y, i: x.i, t: x.t, sol: x.sol, sag: x.sag, d: [-x.r[1], x.r[0]] }); } };
  for (const l of parca) {
    const once = c.length; gir(l); if (!once) continue; const a = c[once - 1], b = c[once], acik = aci(a.d, b.d); if (acik < 12 && boy(fark(a.p, b.p)) < 0.8) { c.splice(once, 1); continue; }
    const kes = acik > 35 ? 12 : 7; let i = once - 1, j = once; while (i > 0 && c[i - 1].y === a.y && boy(fark(c[i].p, a.p)) < kes) i--; while (j < c.length - 2 && boy(fark(c[j].p, b.p)) < kes) j++;
    const A = c[i], B = c[j], h = boy(fark(A.p, B.p)) * (acik > 120 ? 0.9 : 0.45), P1 = [A.p[0] + A.d[0] * h, A.p[1] + A.d[1] * h], P2 = [B.p[0] - B.d[0] * h, B.p[1] - B.d[1] * h], yay = [];
    for (let k = 1; k < 10; k++) { const t = k / 10, m = 1 - t; yay.push({ p: [0, 1].map((q) => m ** 3 * A.p[q] + 3 * m * m * t * P1[q] + 3 * m * t * t * P2[q] + t ** 3 * B.p[q]), w: A.w + (B.w - A.w) * t, kat: Math.max(A.kat, B.kat) }); }
    c.splice(i + 1, j - i - 1, ...yay);
  }
  const o = olcu(c.map((x) => x.p)); c.forEach((x, i) => { x.r = o.dik[i]; x.s = o.s[i]; x.d = [-x.r[1], x.r[0]]; }); return c;
}

/** Hangi yol koyu: rota ve onun çatalda ayrılan / devam eden kolu (ağ boyunca SON_M'de solar); karşı yön ve yan sokaklar açık kalır. Dönüş: (yol, örnek) → 0..1. */
const SON_M = 220;
function koyuluk({ ag, dug }, hali) {
  const kay = new Map(), sira = []; // yol → [{ a, b (örnek aralığı), d0 }]
  for (const x of hali) { if (!x.y) continue; const l = kay.get(x.y); if (!l) { kay.set(x.y, [{ a: x.i, b: x.i, d0: 0 }]); sira.push(x.y); } else { const r = l[0]; r.a = Math.min(r.a, x.i); r.b = Math.max(r.b, x.i); } }
  const uzak = (y, i) => Math.min(...(kay.get(y) ?? []).map((r) => r.d0 + (i < r.a ? y.s[r.a] - y.s[i] : i > r.b ? y.s[i] - y.s[r.b] : 0)), Infinity);
  for (let n = 0; n < sira.length && n < 400; n++) { const y = sira[n]; y.n.forEach((dn, ni) => { const l = dug.get(dn[2]); if (!l || l.length < 2) return; const i = y.sira[ni], D = uzak(y, i); if (D > SON_M) return;
    for (const o of l) { if (o.y === y) continue; const j = o.y.sira[o.i], c = Math.abs(y.dik[i][0] * o.y.dik[j][0] + y.dik[i][1] * o.y.dik[j][1]); if (c < 0.77 || uzak(o.y, j) <= D + 1) continue; (kay.get(o.y) ?? kay.set(o.y, []).get(o.y)).push({ a: j, b: j, d0: D }); sira.push(o.y); } }); }
  return (y, i) => (kay.has(y) ? 1 - yumusak(uzak(y, i) / SON_M) : 0);
}

/** Halıdaki gidiş oklarının yerleri: OK_M'de bir, faz'dan başlayarak [örnek, yer, yön]. */
export const OK_M = 16;
const KENAR = [0, 0, 0.2, 0.42]; // kırmızı halının içindeki beyaz kenar (m); tıkalıda iki kat kalın ve ok çift: renk tek başına anlam taşımaz
export function halideOk(hali, faz = 0) {
  const l = []; let i = 0; if (hali.length < 2) return l;
  for (let s = ((faz % OK_M) + OK_M) % OK_M; s < hali.at(-1).s; s += OK_M) { while (hali[i + 1].s < s) i++; const a = hali[i], b = hali[i + 1], t = (s - a.s) / ((b.s - a.s) || 1); l.push([a, ara(a.p, b.p, t), birim(ara(a.d, b.d, t))]); }
  return l;
}
/** Yol yüzeyi. hali: haliKur çıktısı. pencere: { yer: [lat, lon], r } verilirse yalnız o çevre çizilir. faz: halı oklarının başlangıcı (m). Dönüş: { alan (dolgu, t + z), dikme (kısa 3B parça, h) } GeoJSON. */
export function yuzey(A, hali = [], pencere = null, faz = 0) {
  const { ag, dug, catal, Y } = A, F = { alan: [], dikme: [] }, cz = (l) => l.map(Y.geri), rs = new Set(hali.map((x) => x.y).filter(Boolean)), M = pencere && Y.ileri(pencere.yer), icte = (p) => !M || boy(fark(M, p)) < pencere.r;
  const ters = new Map(); for (const x of hali) if (x.y && !ters.has(x.y)) ters.set(x.y, x.t < 0); // rota yolu çizildiği yönün tersine mi gidiyor
  const koyu = koyuluk(A, hali), alan = (t, kat, cok, z, k = 0, ek = null) => { if (cok.length) F.alan.push({ type: "Feature", properties: { t, z: z ?? (kat + 3) * 10 + GECIS[t] + (k ? 0.5 : 0), k, ...ek }, geometry: { type: "MultiPolygon", coordinates: cok.map((h) => h.map(cz)) } }); };
  const kavsak = (y, bas) => { const n = y.n[bas ? 0 : y.n.length - 1][2], l = dug.get(n) ?? []; if (l.length < 3 && !(l.length === 2 && l.some((k) => !k.bas && !k.son))) return 0; if (catal.some((c) => c.id === n)) return 0; return Math.max(...l.filter((k) => k.y !== y).map((k) => k.y.g / 2), 0) + 3; };
  for (const y of ag) {
    if (y.tunel && !rs.has(y)) continue; const i0 = y.e.findIndex(icte), i1 = y.e.findLastIndex(icte); if (i1 - i0 < 1) continue;
    const h = (e, tas, a = i0, b = i1) => [bant(y, (i) => -y.h[i] - e(i), (i) => y.h[i] + e(i), a, b, tas)], cizgili = buyuk(y);
    const K = []; for (let i = i0; i <= i1; i++) { const q = Math.round(koyu(y, i) * 20) / 20, r = K.at(-1); if (r && (r.k === q || i === r.a)) r.b = i; else { if (r) r.b = i; K.push({ a: i, b: i, k: q }); } } // koyuluğu aynı kalan parçalar
    const parcali = (t, e, tas) => { for (const { a, b, k } of K) if (b > a) alan(t, y.kat, [h(e, tas, a, b)], undefined, k); };
    const kal = cizgili ? 0.9 : 1.4, alt = [0, y.n.length - 1].map((n) => Math.min(y.kat, ...(dug.get(y.n[n][2]) ?? []).map((k) => k.y.kat))), rampa = (i) => (alt[0] < y.kat ? yumusak(y.s[i] / RAMPA_M) : 1) * (alt[1] < y.kat ? yumusak((y.L - y.s[i]) / RAMPA_M) : 1); // köprü başı: alt kattaki komşudan yükselir
    if (y.kat > 0) alan("golge", y.kat, [h((i) => y.b[i] + 3 * rampa(i))]); // üstten geçen yol altına gölge düşürür: hangisi üstte belli olur
    alan("kenar", y.kat, [h((i) => y.b[i] + kal * rampa(i))]); if (Math.min(...alt) < y.kat) alan("kenar", Math.min(...alt), [h((i) => y.b[i] + kal)]); parcali("asfalt", (i) => y.b[i], 0.5);
    if (cizgili) { parcali("cizgi", () => CIZGI / 2, 0.6); parcali("ic", () => -CIZGI / 2, 1.2); }
    // Şerit çizgileri: yalnız şerit sayısı kayıtlı yolda; kavşak içinde ve yol henüz genişlemediyse yok.
    const ns = sayi(y.serit), k0 = Math.max(y.s[i0], kavsak(y, true)), k1 = Math.min(y.s[i1], y.L - kavsak(y, false)); if (ns < 2 || y.donel) continue;
    const ileri = y.tek ? ns : sayi(y.ileri) || ns - (sayi(y.geri) || Math.floor(ns / 2)), [dolu, bos] = /^(motorway|trunk)$/.test(y.sinif) ? [6, 9] : [3, 3], cizgi = []; // KGM: otoyol 6 dolu + 9 boş, şehir içi 3 + 3
    const yer = (s) => { let i = Math.min(y.e.length - 2, Math.floor((s / y.L) * (y.e.length - 1))); while (i > 0 && y.s[i] > s) i--; while (i < y.e.length - 2 && y.s[i + 1] <= s) i++; return i; }, genis = (s) => (2 * y.h[yer(s)]) / ns >= 2.7, ayrac = ns - ileri;
    for (let j = 1; j < ns; j++) { const orta = !y.tek && j === ayrac; if (!orta && (rs.has(y) ? !y.tek && (ters.get(y) ? j > ayrac : j < ayrac) : !y.tek || !K.some((r) => r.k))) continue; // şerit çizgisi yalnız rotanın kendi yönünde ve ondan ayrılan kolda: karşı yönde ve yan yolda çizilmez: sürücüye bilgi vermez, kalabalık yapar
      const u = (i) => -y.h[i] + (2 * y.h[i] * j) / ns; // sağdan akan trafik: geliş solda
      const nokta = (s) => { const i = yer(s); return ara(ofset(y, i, u(i)), ofset(y, i + 1, u(i + 1)), (s - y.s[i]) / ((y.s[i + 1] - y.s[i]) || 1)); };
      if (orta) { const p = []; for (let s = k0; s <= k1; s += ADIM) if (genis(s)) p.push(nokta(s)); if (p.length > 1) cizgi.push([kalin(seyrelt(p), CIZGI)]); } else for (let s = Math.ceil(k0 / (dolu + bos)) * (dolu + bos); s + dolu < k1; s += dolu + bos) if (genis(s)) cizgi.push([kalin([nokta(s), nokta(s + dolu)], CIZGI)]); }
    alan("serit", y.kat, cizgi, undefined, K.some((r) => r.k) ? 1 : 0);
  }
  // Ayrım burnu: iki kolun iç kenarları ayrıldıktan sonra aradaki boyalı alan; rotadaki çatalda ucunda dikme.
  for (const { L, R, g, ters, N } of catal) { if (ters || L.kat !== R.kat || !buyuk(g) || !icte(N)) continue; const lk = L.e.slice(0, 90).map((_, i) => ofset(L, i, L.h[i])), a = [], b = []; let s0 = 0; if (lk.length < 2) continue;
    for (let i = 0; i < R.e.length && R.s[i] < 260; i++) { const q = ofset(R, i, -R.h[i]), z = izdusum(lk, q); if (z.u < 0.2) { if (a.length) break; s0 = R.s[i]; continue; } a.push(q); b.push(z.p); if (z.d > 5 || R.s[i] - s0 > 55) break; }
    if (a.length < 3) continue; alan("burun", R.kat, [[[...a, ...[...b].reverse(), a[0]]]], undefined, Math.round(koyu(R, 0) * 20) / 20);
    const l = []; for (let i = 1; i + 1 < a.length; i++) if (boy(fark(a[i], b[i])) > 0.8) l.push([kalin([a[i + 1], ara(a[i], b[i], 0.5), b[i + 1]], 0.55)]);
    alan("tarama", R.kat, l);
    if (rs.has(g) && (rs.has(L) || rs.has(R))) { const uc = ara(a.at(-1), b.at(-1), 0.5), hal = []; for (let i = 0; i <= 10; i++) { const t = i / 5 * Math.PI; hal.push([uc[0] + Math.cos(t) * 0.9, uc[1] + Math.sin(t) * 0.9]); } F.dikme.push({ type: "Feature", properties: { t: "burun", h: 1.3 }, geometry: { type: "Polygon", coordinates: [cz(hal)] } }); }
  }
  // Rota halısı: kısa bantlar (kat değişince ve en çok 12 örnekte bir bölünür), üstünde gidiş okları; üst katın altında kalan yeri soluk iz.
  const H = { e: hali.map((x) => x.p), dik: hali.map((x) => x.r) }, serit_ = (i, j, t = 0.2, pay = 0) => [bant(H, (k) => -hali[k].w - pay, (k) => hali[k].w + pay, i, j, t)], duz = (x) => x.yogun ?? 0, ust = ag.filter((o) => o.kat > -3 && !rs.has(o)), ort = [[], [], [], []];
  for (let i = 0; i + 1 < hali.length;) { let j = i + 1; while (j + 1 < hali.length && j - i < 12 && hali[j].kat === hali[i].kat && hali[j + 1].kat === hali[i].kat && duz(hali[j]) === duz(hali[i])) j++; if (icte(hali[i].p) || icte(hali[j].p)) { const kat = Math.max(hali[i].kat, hali[j].kat), t = hali[i].kat === hali[j].kat ? 0.2 : 1.6, y = duz(hali[i]); alan("hali", kat, [serit_(i, j, t, -KENAR[y])], undefined, 0, { d: y }); if (y > 1) alan("halikenar", kat, [serit_(i, j, t)]); } i = j; } // kat başında asfaltın taşması (1,2 m) halıyı örtmesin
  hali.forEach((x, i) => { if (i && icte(x.p) && ust.some((o) => o.kat > x.kat && izdusum(o.e, x.p).d < o.g / 2 + o.b0 + 1)) ort[duz(hali[i - 1])].push(serit_(i - 1, i, 0)); }); ort.forEach((l, y) => alan("hayalet", 0, l, 99, 0, { d: y }));
  const git = new Map(); for (const [x, p, d] of halideOk(hali, faz)) if (icte(p)) { const a = `${x.kat}|${duz(x) > 1 ? duz(x) : 0}`; (git.get(a) ?? git.set(a, []).get(a)).push([p, d, Math.min(1, (x.w - KENAR[duz(x)]) * 0.52)]); } // kırmızı halıda ok beyaz
  for (const [a, l] of git) { const [kat, y] = a.split("|").map(Number); alan("git", kat, l.flatMap(([p, d, b]) => (y ? [0, 2.4].slice(0, y - 1).flatMap((g) => damga(OK.git.map((h) => h.map(([q, r]) => [q * b, r * b - g])), p, d)) : damga(OK.git, p, d))), undefined, 0, { beyaz: y ? 1 : 0 }); }
  // Yola boyalı dönüş okları: yalnız kayıtlı şeritte; halının altındaki şeritte ayrıca ok yok.
  const orten = new Map(); for (const x of hali) if (x.y) (orten.get(x.y) ?? orten.set(x.y, new Map()).get(x.y)).set(x.i, x);
  for (const y of ag) { const yaz = y.donus?.split("|"), ok = []; if (!yaz || !y.tek || yaz.length !== y.ns) continue;
    for (const m of [22, 60, 105]) { if (m > y.L - 8) break; const i = Math.max(1, y.s.findIndex((x) => x >= y.L - m)), x = orten.get(y)?.get(i); if (!icte(y.e[i])) continue;
      yaz.forEach((a, j) => { const u = -y.h[i] + (2 * y.h[i] * (j + 0.5)) / y.ns; if (x && u * x.t > x.sol && u * x.t < x.sag) return; for (const t of a.split(";")) if (OK[t]) ok.push(...damga(OK[t], ofset(y, i, u), [-y.dik[i][1], y.dik[i][0]])); }); }
    alan("yon", y.kat, ok); }
  return Object.fromEntries(Object.entries(F).map(([k, features]) => [k, { type: "FeatureCollection", features }]));
}
