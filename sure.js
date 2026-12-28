// Yol süresi motoru: TomTom'un canlı, her zamanki ve boş yol sürelerinden tek tahmin; çıkış saati planı. Saf (DOM/ağ yok): test/sure.test.mjs.
/** TomTom o anın hızını sayar; trafik yükselirken yol boyunca daha da sıkışır ve süre kısa kalır, azalırken kalmaz. Kıyas (test/trafik-kiyas.mjs, 2026-12-28, Google'a göre): 17:09-18:17'de %14-18 kısa, 18:33'te %9-13, 19:43'te sapma yok.
 * Boş yolun %40 üstünde tam uygulanır. Sabah saatleri tek örnekten kabul; gün ortası, gece ve hafta sonu ölçülmedi: pay yok. */
export const SIKISIK_PAY = 0.14, TAM_SIKISIK = 0.4;
const YUKSELIS = [[390, 420, 510, 570], [930, 960, 1095, 1170]]; // hafta içi, gün dakikası: başlar, tam, azalmaya başlar, biter (06:30-09:30, 15:30-19:30)
// Okul ve işlerin kapalı olduğu günler: "her zamanki yoğunluk" geçerli değildir. shortcut: dinî bayramlar 2027 sonuna kadar yazılı, 2028'den önce eklenir.
const SABIT_TATIL = new Set(["01-01", "04-23", "05-01", "05-19", "07-15", "08-30", "10-29"]);
const BAYRAM = [["2027-03-09", "2027-03-11"], ["2027-05-16", "2027-05-19"]];
const gunu = (ms) => new Date(ms + 3 * 3600000).toISOString().slice(0, 10);
export const tatilMi = (ms) => { const g = gunu(ms); return SABIT_TATIL.has(g.slice(5)) || BAYRAM.some(([a, b]) => g >= a && g <= b); };

/** Trafiğin yükseldiği saatlerde 1, dışında 0, arada kademeli. */
export const yukselis = (ms) => { const d = new Date(ms + 3 * 3600000), dk = d.getUTCHours() * 60 + d.getUTCMinutes(); if (d.getUTCDay() % 6 === 0 || tatilMi(ms)) return 0;
  return Math.max(0, ...YUKSELIS.map(([a, b, c, e]) => Math.min(1, (dk - a) / (b - a), (e - dk) / (e - c)))); };
/** TomTom özeti → { sureS, gecikmeS }. Trafik yükselirken canlı veri yoğunluğu eksik görürse her zamanki süre taban olur; gecikme = boş yola göre fazlalık. Ek alanlar yoksa TomTom'un sayısı aynen kalır. */
export function sureTahmini(s, simdi = Date.now()) {
  const canli = Math.trunc(s?.travelTimeInSeconds) || 0, bos = s?.noTrafficTravelTimeInSeconds, her = s?.historicTrafficTravelTimeInSeconds;
  if (!(bos > 0) || !(her > 0) || !canli) return { sureS: canli, gecikmeS: Math.trunc(s?.trafficDelayInSeconds) || 0 };
  const y = yukselis(Date.parse(s.departureTime) || simdi), taban = canli + y * Math.max(0, her - canli), sureS = Math.round(taban * (1 + y * SIKISIK_PAY * Math.min(1, Math.max(0, taban / bos - 1) / TAM_SIKISIK)));
  return { sureS, gecikmeS: Math.max(0, Math.round(sureS - bos)) };
}

/** İleri saatte çıkışta havanın süreye payı (yaklaşık kabul: kaynaktan ve gerçek sürüşten doğrulanmadı). Şu anki süreye eklenmez: canlı trafik havayı zaten içerir. */
export const HAVA_PAY = { kar: 1.2, buz: 1.15, sis: 1.1, yagmur: 1.07, ruzgar: 1 };
export const havaliSure = (sn, tur) => Math.round(sn * (HAVA_PAY[tur] ?? 1));

const YARIM = 30 * 60000;
/** Karşılaştırılacak çıkış saatleri: en az 15 dk sonraki yarım saatten başlayarak n tane. */
export const cikisSaatleri = (simdi, n = 5) => { const ilk = Math.ceil((simdi + YARIM / 2) / YARIM) * YARIM; return Array.from({ length: n }, (_, i) => ilk + i * YARIM); };
/** [{ t, sn }] (ilki şimdi) → en iyi çıkışın sırası ve kazanç dk'sı. En kısadan en çok 3 dk uzun olan ilk saat yeter (boşuna geç çıkılmaz). 5 dk ve %10'dan az kazanç için bekletilmez: şimdi (0). */
export function enIyiCikis(l) {
  const enAz = Math.min(...l.map((x) => x.sn)), i = l.findIndex((x) => x.sn <= enAz + 180), k = l[0].sn - l[i].sn;
  return k >= 300 && k >= l[0].sn * 0.1 ? { i, dk: Math.round(l[0].sn / 60) - Math.round(l[i].sn / 60) } : { i: 0, dk: 0 };
}
