// Araç işareti: 3B modelden üretilmiş kareler (tasarim/araclar-3b-2026-12-27/araclar.py). Kare, haritanın eğimine ve aracın ekrandaki yönüne göre seçilir: tepeden gerçek oranıyla, eğik bakışta arkadan görünür.
// Tablo: 11 sütun, 288 px kare. 0 = tepeden; sonra EGIM'in her biri için 0..180° (10° adım). Öbür yarı aynalanır.
export const ARACLAR = [["sedan", "Sedan"], ["hatchback", "Hatchback"], ["suv", "SUV"], ["spor", "Spor"], ["kamyonet", "Kamyonet"], ["taksi", "Taksi"]];
export const RENKLER = [["beyaz", "Beyaz", "#ffffff"], ["siyah", "Siyah", "#4d535b"], ["gri", "Gri", "#8f979f"], ["kirmizi", "Kırmızı", "#d8262c"], ["mavi", "Mavi", "#1f66d1"], ["yesil", "Yeşil", "#2c9a63"], ["turuncu", "Turuncu", "#f07a1a"]];
export const EGIM = [30, 45, 56, 65], KARE = 288, SUTUN = 11, PXM = 45;
const BOY = 148, YAKIN = 23, UZAK = 9; // tuval kenarı (css px); 1 metrenin ekrandaki boyu yakın sürüşte ve genel bakışta

/** Eğim ve göreli yön → { i: kare sırası, ayna, don: kalan 2B dönüş (derece) }. */
export function kareSec(egim, goreli) {
  const r = ((goreli % 360) + 360) % 360; if (egim < 15) return { i: 0, ayna: false, don: r };
  let e = 0; EGIM.forEach((x, k) => { if (Math.abs(x - egim) < Math.abs(EGIM[e] - egim)) e = k; });
  const ayna = r > 180, a = ayna ? 360 - r : r, k = Math.round(a / 10); return { i: 1 + e * 19 + k, ayna, don: (ayna ? -1 : 1) * (a - k * 10) };
}
/** Yakınlığa göre 1 metrenin ekran boyu: uzaklaşınca araç küçülür, yolu örtmez. */
export const metreBoyu = (zoom) => UZAK + (YAKIN - UZAK) * Math.min(1, Math.max(0, (zoom - 13.5) / 4.5));

const resim = (u) => new Promise((ok, red) => { const r = new Image(); r.onload = () => ok(r); r.onerror = () => red(new Error("araç resmi yok: " + u)); r.src = u; });
const tuval = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
/** Nötr resim + boya maskesi → seçilen renkte tuval. */
async function boya(ad, renk) {
  const [r, m] = await Promise.all([resim(`arac/${ad}.webp`), ad.startsWith("taksi") ? null : resim(`arac/${ad}-boya.webp`)]), t = tuval(r.width, r.height), g = t.getContext("2d"); g.drawImage(r, 0, 0); if (!m) return t;
  const k = tuval(r.width, r.height), q = k.getContext("2d"); q.drawImage(m, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = RENKLER.find((x) => x[0] === renk)?.[2] ?? "#ffffff"; q.fillRect(0, 0, k.width, k.height);
  g.globalCompositeOperation = "multiply"; g.drawImage(k, 0, 0); k.width = k.height = 0; return t; // çarpma: gölge ve parlama boyanın üstünde kalır
}
/** Ayar ekranının küçük resmi. */
export async function kucukCiz(el, ad, renk) { try { const t = await boya(`${ad}-kucuk`, renk); el.width = t.width; el.height = t.height; el.getContext("2d").drawImage(t, 0, 0); } catch { /* çevrimdışı ve henüz inmedi: ad yazısı kalır */ } }

export class AracIsaret {
  constructor() { const k = Math.min(3, globalThis.devicePixelRatio || 1); this.k = k; this.el = tuval(BOY * k, BOY * k); this.el.className = "arac-kare"; this.el.style.cssText = `display:block;width:${BOY}px;height:${BOY}px`; this.tablo = null; this.sec = ""; this.son = ""; }
  /** Araç ve renk. Yüklenene dek eldeki tablo, o da yoksa yön oku görünür; inmezse 5 sn'de bir yeniden denenir. */
  async ac(ad, renk) {
    const s = `${ad}|${renk}`; if (s === this.sec) return; this.sec = s;
    try { const t = await boya(ad, renk); if (this.sec === s) { this.tablo = t; this.son = ""; this.ciz(...(this.arg ?? [0, 0, 19, false])); } } catch { setTimeout(() => { if (this.sec === s) { this.sec = ""; this.ac(ad, renk); } }, 5000); }
  }
  /** Kareler inene kadar: mavi disk ve gidiş yönü. */
  ok(goreli) {
    const im = "ok" + goreli.toFixed(0); if (im === this.son) return; this.son = im; const g = this.el.getContext("2d"), k = this.k; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.el.width, this.el.height); g.setTransform(k, 0, 0, k, (BOY * k) / 2, (BOY * k) / 2); g.rotate((goreli * Math.PI) / 180);
    g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fillStyle = "#1f66d1"; g.fill(); g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke(); g.beginPath(); g.moveTo(0, -13); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.fillStyle = "#fff"; g.fill();
  }
  ciz(egim, goreli, zoom, far) {
    this.arg = [egim, goreli, zoom, far]; if (!this.tablo) return this.ok(goreli); const s = kareSec(egim, goreli), m = metreBoyu(zoom), im = `${s.i}|${s.ayna}|${s.don.toFixed(1)}|${m.toFixed(1)}|${far}|${egim.toFixed(0)}`; if (im === this.son) return; this.son = im;
    const g = this.el.getContext("2d"), k = this.k, R = Math.PI / 180; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.el.width, this.el.height); g.setTransform(k, 0, 0, k, (BOY * k) / 2, (BOY * k) / 2); g.imageSmoothingQuality = "high";
    if (far && egim < 35) { /* eğik bakışta ışık aracın arkasında kalır, yalnız aynaların yanından taşar */ g.save(); g.scale(1, Math.cos(egim * R)); g.rotate(goreli * R); const u = Math.min(5.6 * m, BOY / 2 - 2), l = g.createLinearGradient(0, -1.6 * m, 0, -u); /* ışık tuvalin kenarında kesilmez */ l.addColorStop(0, "rgba(255,244,214,.16)"); l.addColorStop(1, "rgba(255,244,214,0)"); g.fillStyle = l; for (const y of [-1, 1]) for (const w of [1, 0.7, 0.4]) { const x = y * 0.62 * m; g.beginPath(); g.moveTo(x - 0.2 * w * m, -1.6 * m); g.lineTo(x + 0.2 * w * m, -1.6 * m); g.lineTo(x + (y * 0.3 + 0.75 * w) * m, -u); g.lineTo(x + (y * 0.3 - 0.75 * w) * m, -u); g.fill(); } g.restore(); }
    g.rotate(s.don * R); if (s.ayna) g.scale(-1, 1); const b = (KARE / PXM) * m; g.drawImage(this.tablo, (s.i % SUTUN) * KARE, Math.floor(s.i / SUTUN) * KARE, KARE, KARE, -b / 2, -b / 2, b, b);
  }
}
