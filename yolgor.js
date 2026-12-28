// Sürüşte gerçek yol görünümü: işçiyi yönetir, gelen yüzeyi haritaya, izi sürüş akışına verir. İşçi açılamazsa rota çizgisi olduğu gibi kalır.
import { yolMod, yolYaz, rotaCizgisi } from "./yolcizim.js";

const YENILE_M = 150, BEKLE_MS = 8000; // araç bu kadar ilerleyince yeni pencere; yanıt bu sürede gelmezse yeniden istenir
const BAYAT_M = 800, ESKI_MS = 600, SESSIZ = 3; // yüzey bu kadar geride kalınca, yeni rotada bu süre sonunda silinir; işçi bu kadar istekte susarsa yeniden açılır

/** İnen yol karoları nereden geçildiğini gösterir: sürüş bitince ve "Son gidilenleri sil"de telefondan silinir. */
export const yolSil = async (depo = globalThis.caches) => { for (const k of (await depo?.keys()) ?? []) if (k.startsWith("yol-")) await depo.delete(k); };

export class YolGorunum {
  constructor(harita, akis) { Object.assign(this, { harita, akis, isci: null, no: 0, acik: false, rota: null, m: null, istekMs: null, sessiz: 0, son: null, sayi: 0, eski: 0 }); }
  /** Yeni rota (yeniden rota dahil). Yenisi gecikirse eski yüzey silinir: sürücüye eski yol gösterilmez, rota çizgisi görünür. */
  basla(rota, yogun = []) {
    this.rota = rota; this.yogun = yogun; clearTimeout(this.eski);
    if (!this.acik) { this.acik = true; this.son = null; this.gorunum(); } else this.eski = setTimeout(() => this.bosalt(), ESKI_MS);
    this.isciKur(); this.iste(0);
  }
  /** İşçiyi (kapalıysa) açar, rotayı verir. */
  isciKur() {
    if (!this.isci) try { const i = this.isci = new Worker(new URL("./yolisci.js", import.meta.url), { type: "module" }); i.onmessage = (e) => this.gelen(e.data); i.onerror = (e) => { if (this.isci !== i) return; this.hata = String(e.message ?? "işçi"); this.kapat(); this.bosalt(); }; } catch (e) { this.hata = String(e); }
    const r = this.rota; this.no++; this.m = null; this.istekMs = null; this.sessiz = 0;
    this.isci?.postMessage({ t: "rota", no: this.no, nokta: Float64Array.from(r.nokta.flat()), man: r.manevralar.map((x) => ({ m: x.mesafeM, seritler: (x.seritler ?? []).map((s) => ({ izlenen: !!s.izlenen })) })), yogun: this.yogun });
  }
  /** Yoldayken trafik değişti: halının rengi hemen yenilenir. */
  trafik(yogun, m) { if (!this.acik) return; this.yogun = yogun; this.isci?.postMessage({ t: "yogun", no: this.no, yogun }); this.m = null; this.iste(m); }
  kapat() { this.isci?.terminate(); this.isci = null; }
  /** Yüzeyi kaldırır, rota çizgisini geri getirir. */
  bosalt() { if (!this.son) return; this.son = null; yolYaz(this.harita, null); rotaCizgisi(this.harita, false); }
  /** Araç m metrede: gerekiyorsa yeni pencere ister. Yanıt gelmiyorsa işçiyi yeniler (iOS arka planda susturabiliyor). */
  iste(m, simdi = performance.now()) {
    if (!this.acik) return; if (this.son && Math.abs(m - this.son.m) > BAYAT_M) this.bosalt();
    if (this.istekMs != null) { if (simdi - this.istekMs < BEKLE_MS) return; if (!this.isci || ++this.sessiz >= SESSIZ) { this.kapat(); this.isciKur(); } }
    else if (this.m != null && Math.abs(m - this.m) < YENILE_M) return;
    this.istekMs = simdi; this.isci?.postMessage({ t: "pencere", no: this.no, m: Math.max(0, m) });
  }
  /** Aracın üstünde olduğu yolun levha türü; yol verisi yoksa null. */
  levha(m) { return this.son?.levha?.findLast((x) => x[0] <= m)?.[1] ?? null; }
  gelen(d) {
    if (d.no !== this.no || !this.acik) return; this.sessiz = 0; if (d.t === "hata") { this.hata = d.hata; return; } // istek açık kalır: BEKLE_MS sonra yeniden denenir
    clearTimeout(this.eski); this.istekMs = null; this.m = d.m; this.son = d; this.sayi++; this.akis.iz = d.iz; yolYaz(this.harita, d); rotaCizgisi(this.harita, true);
  }
  /** Katmanlar yeniden kurulunca (tema, grafik bağlamı): sürüş görünümünü geri getirir. */
  gorunum() { if (!this.harita.getLayer("yol-alan")) return; yolMod(this.harita, this.acik); if (this.acik && this.son) yolYaz(this.harita, this.son); rotaCizgisi(this.harita, this.acik && !!this.son); }
  bitir() { if (!this.acik) return; this.acik = false; this.no++; this.son = null; clearTimeout(this.eski); this.gorunum(); this.kapat(); yolSil().catch(() => {}); }
}
