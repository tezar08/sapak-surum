// Rota boyunca hava uyarısı: Android hava/OpenMeteo.kt rotaUstu'nun aynası (5 nokta, tek istek, anahtarsız, doğrudan tarayıcıdan).
// Yanıt yalnız bellekte tutulur (10 dk), diske yazılmaz. Ağ/yanıt hatası = uyarı yok (sessiz).
import { rotadaKes, uzunluk } from "./geo.js";
export const ESIK = { yagmurMm: 0.1, buzC: 1, karCm: 0.1, sisM: 1000, ruzgarKmh: 60 };
const ONBELLEK_MS = 10 * 60000;
const bellek = new Map(); // url → { t, govde }
const SIRA = ["kar", "buz", "sis", "ruzgar", "yagmur"]; // önem sırası
export const HAVA_AD = { kar: "Kar", buz: "Buzlanma", sis: "Sis", ruzgar: "Rüzgâr", yagmur: "Yağmur" };

/** Rotadan en çok [adet] nokta, mesafece eşit aralıklı: [{ nokta: [lat, lon], oran }] (nokta sırası değil: şehir içi noktaları sık). */
export function ornekle(nokta, adet = 5) {
  const n = nokta.length; if (!n) return [];
  const k = Math.min(adet, n), L = uzunluk(nokta);
  return Array.from({ length: k }, (_, i) => { const oran = k === 1 ? 0 : i / (k - 1); return { nokta: rotadaKes(nokta, L * oran).nokta, oran }; });
}
/** Sapma noktasına en yakın sokak adı: o mesafeden önceki son adlı manevra; yoksa "". */
export function yerAdi(manevralar, mesafeM) {
  let ad = ""; for (const m of manevralar ?? []) { if (m.mesafeM > mesafeM) break; if (m.sokak && m.tur !== "varis") ad = m.sokak; } return ad;
}
/** Open-Meteo yanıtı (tek konum = nesne, çok konum = dizi) + her örnek noktanın varış zamanı (ms) → en önemli uyarı { tur, i } ya da null. */
export function havaUyarisi(govde, zamanlar) {
  const liste = Array.isArray(govde) ? govde : [govde];
  let en = null;
  liste.forEach((o, i) => {
    const h = o?.hourly; if (!h?.time?.length || zamanlar[i] == null) return;
    const ms = h.time.map((t) => Date.parse(t + "Z")); // timezone=GMT: saatler UTC
    const k = ms.reduce((b, v, j) => (Math.abs(v - zamanlar[i]) < Math.abs(ms[b] - zamanlar[i]) ? j : b), 0);
    const d = (ad) => h[ad]?.[k];
    const var_ = { kar: (d("snowfall") ?? 0) >= ESIK.karCm, buz: (d("temperature_2m") ?? 99) <= ESIK.buzC && [k, k - 1, k - 2, k - 3].some((j) => h.precipitation?.[j] >= ESIK.yagmurMm), sis: d("visibility") != null && d("visibility") < ESIK.sisM, ruzgar: (d("wind_gusts_10m") ?? 0) >= ESIK.ruzgarKmh, yagmur: (d("precipitation") ?? 0) >= ESIK.yagmurMm };
    const tur = SIRA.find((s) => var_[s]); if (tur && (!en || SIRA.indexOf(tur) < SIRA.indexOf(en.tur))) en = { tur, i };
  });
  return en;
}
/** Seçili rota için uyarı: { tur, yer } | null. baslaMs = sürüş başlangıcı tahmini (şimdi). getir test için değiştirilebilir. */
export async function rotaHavasi(rota, baslaMs, getir = fetch, simdi = Date.now(), taban = "https://api.open-meteo.com") {
  try {
    const o = ornekle(rota.nokta); if (!o.length) return null;
    const url = `${taban}/v1/forecast?latitude=${o.map((x) => x.nokta[0].toFixed(3)).join(",")}&longitude=${o.map((x) => x.nokta[1].toFixed(3)).join(",")}&hourly=precipitation,snowfall,visibility,wind_gusts_10m,temperature_2m&forecast_days=2&timezone=GMT`;
    let k = bellek.get(url);
    if (!k || simdi - k.t > ONBELLEK_MS) { const r = await getir(url); if (!r.ok) return null; k = { t: simdi, govde: await r.json() }; bellek.set(url, k); }
    const u = havaUyarisi(k.govde, o.map((x) => baslaMs + rota.sureS * 1000 * x.oran));
    return u && { tur: u.tur, yer: yerAdi(rota.manevralar, rota.mesafeM * o[u.i].oran) };
  } catch { return null; }
}
export const havaMetni = (u) => `${HAVA_AD[u.tur]} · ${u.yer ? u.yer + " civarı" : "rotada"}`;
export const havaOnbellekSifirla = () => bellek.clear();
