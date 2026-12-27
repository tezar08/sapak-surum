// Gösterim yardımcıları (rota üstünde nokta ve kırpma). Sürüş kararı burada değil, core SurusIzleyici'de.
const R = 6371008.8, rad = Math.PI / 180;
export function mesafe(a, b) {
  const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function uzunluk(n) { let s = 0; for (let i = 1; i < n.length; i++) s += mesafe(n[i - 1], n[i]); return s; }
/** Rota başından [m] metredeki nokta ve oradan sona kalan çizgi. */
export function rotadaKes(n, m) {
  let kum = 0;
  for (let i = 1; i < n.length; i++) {
    const d = mesafe(n[i - 1], n[i]);
    if (kum + d >= m) {
      const f = d === 0 ? 0 : Math.max(0, (m - kum) / d);
      const p = [n[i - 1][0] + (n[i][0] - n[i - 1][0]) * f, n[i - 1][1] + (n[i][1] - n[i - 1][1]) * f];
      return { nokta: p, kalan: [p, ...n.slice(i)] };
    }
    kum += d;
  }
  const s = n[n.length - 1]; return { nokta: s, kalan: [s, s] };
}
/** a→b yönü, derece (0 = kuzey, saat yönü). */
export function yon(a, b) {
  const dLon = (b[1] - a[1]) * rad, la1 = a[0] * rad, la2 = b[0] * rad;
  return ((Math.atan2(Math.sin(dLon) * Math.cos(la2), Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLon)) / rad) + 360) % 360;
}
/** [-180,180) en kısa açı farkı. */
export const aciFark = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
