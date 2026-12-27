// Yol üstü yardımcılar (saf, DOM yok; birim testli): bilinen sabit kameralar, İSPARK boş yerleri, ara duraklı rota.
import { mesafe, yon } from "./geo.js";

export const KAMERA_YAKIN_M = 25, KAMERA_GOR_M = 600;
/** Rotanın üstündeki kameralar [{ m, sinir }], yol sırasıyla. Kameranın ekseni biliniyorsa rotanın yönüyle 40°'den çok ayrılan (kesen yol) sayılmaz. */
export function rotadaKameralar(nokta, kum, kameralar) {
  const l = []; if (nokta.length < 2) return l;
  const la = nokta.map((n) => n[0]), lo = nokta.map((n) => n[1]), pay = 0.0005, kutu = [Math.min(...la) - pay, Math.max(...la) + pay, Math.min(...lo) - pay, Math.max(...lo) + pay];
  for (const [y, x, eksen, sinir] of kameralar ?? []) {
    if (y < kutu[0] || y > kutu[1] || x < kutu[2] || x > kutu[3]) continue;
    const ky = 111320, kx = ky * Math.cos((y * Math.PI) / 180); let en = KAMERA_YAKIN_M, m = null;
    for (let i = 1; i < nokta.length; i++) {
      const ax = (lo[i - 1] - x) * kx, ay = (la[i - 1] - y) * ky, dx = (lo[i] - lo[i - 1]) * kx, dy = (la[i] - la[i - 1]) * ky, b2 = dx * dx + dy * dy;
      if (!b2) continue;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / b2)), u = Math.hypot(ax + t * dx, ay + t * dy); if (u > en) continue;
      if (eksen != null) { const f = Math.abs((yon(nokta[i - 1], nokta[i]) % 180) - eksen); if (Math.min(f, 180 - f) > 40) continue; }
      en = u; m = kum[i - 1] + t * (kum[i] - kum[i - 1]);
    }
    if (m != null) l.push({ m, sinir });
  }
  return l.sort((a, b) => a.m - b.m);
}
export const siradakiKamera = (l, m) => { const k = (l ?? []).find((x) => x.m > m); return k && k.m - m <= KAMERA_GOR_M ? { uzakM: k.m - m, sinir: k.sinir } : null; };

/** İBB Açık Veri İSPARK yanıtı → yer satırları (bozuk satır atılır). Telefon doğrudan sorar: İBB bulut sunucularına yanıt vermiyor. */
export const isparkCoz = (l) => (Array.isArray(l) ? l : []).map((p) => ({ ad: "İSPARK " + String(p?.parkName ?? "").trim().slice(0, 80), adres: "", lat: parseFloat(p?.lat), lon: parseFloat(p?.lng), kap: Math.max(0, +p?.capacity || 0), bos: p?.isOpen ? Math.max(0, +p?.emptyCapacity || 0) : 0, kapali: !p?.isOpen }))
  .filter((x) => x.ad !== "İSPARK " && Math.abs(x.lat - 41) < 1 && Math.abs(x.lon - 29) < 1.5);
export const bosMetni = (x) => (x.kapali ? "kapalı" : x.bos > 0 ? `${x.bos} boş yer` : "dolu");
/** Otopark sonuçları: İSPARK öne geçer, aynı otoparkın TomTom kaydı (80 m içinde İSPARK adlı ya da 25 m içinde) düşer. */
export const otoparkBirlestir = (tt, ispark) => [...ispark, ...tt.filter((x) => !ispark.some((i) => { const m = mesafe([x.lat, x.lon], [i.lat, i.lon]); return m < 25 || (m < 80 && /[iİ]spark/i.test(x.ad)); }))];
/** Hedefe en yakın, açık ve boş yeri olan İSPARK (enM içinde) ya da null. */
export const yakinOtopark = (ispark, lat, lon, enM = 800) => ispark.filter((x) => x.bos > 0).map((x) => ({ ...x, m: Math.round(mesafe([lat, lon], [x.lat, x.lon])) })).filter((x) => x.m <= enM).sort((a, b) => a.m - b.m)[0] ?? null;

/** Ara duraklı yol: iki parça tek rota gibi gösterilir; sürüş ilk parçayla (r.ilk) başlar. */
export function yolBirlestir(ilk, son) {
  const n = ilk.nokta.length, kay = (l) => (l ?? []).map((x) => ({ ...x, bas: x.bas + n, son: x.son + n }));
  return { ...ilk, nokta: [...ilk.nokta, ...son.nokta], mesafeM: ilk.mesafeM + son.mesafeM, sureS: ilk.sureS + son.sureS, gecikmeS: (ilk.gecikmeS ?? 0) + (son.gecikmeS ?? 0),
    manevralar: [...ilk.manevralar.slice(0, -1), ...son.manevralar.map((m) => ({ ...m, mesafeM: m.mesafeM + ilk.mesafeM }))], sinirlar: [...(ilk.sinirlar ?? []), ...kay(son.sinirlar)], trafik: [...(ilk.trafik ?? []), ...kay(son.trafik)],
    ucretli: ilk.ucretli || son.ucretli, feribot: ilk.feribot || son.feribot, ilk };
}
