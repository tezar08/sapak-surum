// Sürüş akışının saf kararları (DOM/harita/ses yok; birim testli: test/surus.test.mjs). app.js yalnız bunları çağırır.
export const KABA_KONUM_M = 150; // doğruluk bunun üstündeyse (ağ/baz konumu) işaret ve ilerleme güncellenmez
export const YENIDEN_ARALIK_MS = 15000, ARAC_ZAMAN_ASIMI_MS = 12000;
export const VARIS_YAKIN_M = 100, VARIS_DURUS_MS = 60000, VARIS_UZAK_M = 120, VARIS_DIBI_M = 40, VARIS_UZUN_MS = 180000, DURUS_HIZ_MS = 1.5;

/** Kaba konum: işaret/ilerleme/tahmin saatine dokunmaz, yalnız doğruluk halkası çizilir. */
export const kabaKonum = (dog) => Number.isFinite(dog) && dog > KABA_KONUM_M;

/** Sapma kararı: "varis" (hedefi geçti / varış söylendi) | "yeniRota" | "bekle" (istek sürüyor ya da 15 sn dolmadı) | "yok".
 * hedefUzakM: gerçek konumun rota son noktasına uzaklığı (bilinmiyorsa NaN: kalan mesafe yeter). */
export function sapmaKarari({ sapti, gercek, hedefVar, bekliyor, tMs, sonYenidenMs, kalanRotaM, varisSoylendi, hedefUzakM = NaN }) {
  if (!sapti) return "yok";
  if (varisSoylendi) return "varis";
  if (kalanRotaM <= VARIS_YAKIN_M && !(hedefUzakM > VARIS_UZAK_M) && !(Math.min(kalanRotaM, hedefUzakM) > VARIS_DIBI_M)) return "varis"; // 95 m kala yanlış sokak varış değildir
  if (!gercek || !hedefVar || bekliyor || tMs - sonYenidenMs <= YENIDEN_ARALIK_MS) return "bekle";
  return "yeniRota";
}

/** Hedefe ≤40 m'de 60 sn, ≤100 m'de 3 dk duruş = varış (60 sn'lik kırmızı ışık sürüşü bitirmez). tMs aynı saatten (örnek ve saniyelik tik). Hız bilinmiyorsa (NaN) durum değişmez. */
export class DurusIzleyici {
  constructor() { this.bas = null; }
  adim(kalanM, hizMs, tMs) {
    if (!(kalanM <= VARIS_YAKIN_M)) { this.bas = null; return false; }
    if (Number.isFinite(hizMs)) { if (hizMs >= DURUS_HIZ_MS) this.bas = null; else this.bas ??= tMs; }
    return this.bas != null && tMs - this.bas >= (kalanM <= VARIS_DIBI_M ? VARIS_DURUS_MS : VARIS_UZUN_MS);
  }
  sifirla() { this.bas = null; }
}

/** Varış sesi: çekirdek zaten "Hedefinize ulaştınız" dediyse ikinci cümle söylenmez (çift ses ve kesilme yok). */
export const varisSesiGerek = (anonslar) => !(anonslar ?? []).some((t) => /hedefinize ulaştı/i.test(t));

/** Sapmışken araç işareti ve kamera gerçek konumda; rotadayken rota izdüşümünde. */
export const isaretKonumu = (sapti, izdusum, gercek) => (sapti && gercek ? gercek : izdusum);

/** Kalan süre: TomTom'un manevra başına birikimli süresi (şehir içi yavaş, otoyol hızlı) arasında doğrusal; süreler eksikse mesafe oranı. */
export function kalanSure(rota, ilerlemeM, toplamM) {
  if (!(toplamM > 0)) return rota.sureS;
  const x = Math.min(toplamM, Math.max(0, ilerlemeM));
  let a = [0, 0], b = [toplamM, rota.sureS];
  for (const m of rota.manevralar) {
    if (m.sureS == null) return rota.sureS * (1 - x / toplamM);
    if (m.mesafeM >= toplamM || m.mesafeM < a[0] || m.sureS < a[1] || m.sureS > rota.sureS) continue; // sırasız ya da sınır dışı kayıt eğriyi bozmaz
    if (m.mesafeM > x) { b = [m.mesafeM, m.sureS]; break; }
    a = [m.mesafeM, m.sureS];
  }
  return rota.sureS - (b[0] > a[0] ? a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) : a[1]);
}

/** Konum bekçisi. iPhone duran telefonda yeni konum göndermez: sessizlik kayıp demek değildir. Sessizlikte önce konum tek tek sorulur (SOR_MS), yanıt yoksa izleme
 * yeniden kurulur (KUR_MS); ancak ikisi de sonuçsuz kalırsa ekranda küçük "Konum zayıf" çıkar (yolda ZAYIF_MS, dururken DURAN_MS). Sesli uyarı yoktur; araç bu sırada tahminle ilerler. */
export const SOR_MS = 3000, SOR_ARA_MS = 4000, KUR_MS = 12000, KUR_ARA_MS = 20000, ZAYIF_MS = 20000, DURAN_MS = 60000;
export class KonumBekcisi {
  constructor() { this.basla(0); }
  basla(t) { this.son = this.sorT = this.kurT = t; this.hiz = 0; this.geldi = false; }
  ornek(t, hiz) { this.son = t; this.geldi = true; if (Number.isFinite(hiz)) this.hiz = hiz; }
  /** Saniyede bir: { sor, kur, zayif }. */
  tik(t) {
    const s = t - this.son, sor = s >= SOR_MS && t - this.sorT >= SOR_ARA_MS, kur = s >= KUR_MS && t - this.kurT >= KUR_ARA_MS;
    if (sor) this.sorT = t; if (kur) this.kurT = t;
    return { sor, kur, zayif: s >= (this.geldi && this.hiz < DURUS_HIZ_MS ? DURAN_MS : ZAYIF_MS) };
  }
}

/** /route ve /search isteği: zaman aşımlı; yanıtsız ağ sonsuza dek beklemez. getir = fetch (testte sahte). */
export async function aracGetir(getir, taban, yol, sorgu, zamanMs = ARAC_ZAMAN_ASIMI_MS) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sorgu)) (Array.isArray(v) ? v : [v]).forEach((x) => q.append(k, x));
  let r;
  try { r = await getir(`${taban}${yol}?${q}`, { cache: "no-store", signal: AbortSignal.timeout(zamanMs) }); if (r.ok) return await r.json(); }
  catch (e) { if (e?.name === "TimeoutError" || e?.name === "AbortError") { const h = new Error("Harita hizmeti zamanında yanıt vermedi."); h.zamanAsimi = true; throw h; } throw e; }
  const h = new Error((await r.json().catch(() => ({}))).hata || "Harita hizmetine ulaşılamadı."); h.durum = r.status; throw h;
}
