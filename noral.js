// Nöral Türkçe ses (zerre-tts int8, 8,5 MB; ONNX Runtime Web wasm) — Web Worker'da. İlk kullanımda dosyalar Cache API'ye iner
// (ilerleme ile), sonra çevrimdışı (sw.js tüm önbelleklere bakar). Üretilen ses yalnız bellekte tutulur (küçük LRU), diske yazılmaz.
export const DOSYALAR = [["ses/worker.js", 4e3], ["ses/phonemize-tr.js", 3e3], ["ses/model.json", 1e3], ["ses/lexicon-tr.json", 1175e3], ["ses/model.onnx", 8549e3],
  ["vendor/ort/ort.wasm.min.js", 49e3], ["vendor/ort/ort-wasm-simd-threaded.mjs", 25e3], ["vendor/ort/ort-wasm-simd-threaded.wasm", 11246e3]];
export const TOPLAM_MB = Math.round(DOSYALAR.reduce((s, d) => s + d[1], 0) / 1e6);
export const ONBELLEK = "noral-ses-v1";
const YAVAS_RTF = 0.8; // gerçek zaman faktörü (üretim süresi / ses süresi) bunun üstündeyse cihaz sesine düşülür

export async function kurulu() {
  try { const c = await caches.open(ONBELLEK); return (await Promise.all(DOSYALAR.map((d) => c.match(d[0])))).every(Boolean); } catch { return false; }
}
/** Eksik dosyaları indirir; ilerle(0..1). Hata atar (çağıran yakalar). */
export async function indir(ilerle = () => {}) {
  const c = await caches.open(ONBELLEK); const toplam = DOSYALAR.reduce((s, d) => s + d[1], 0); let alinan = 0;
  for (const [yol, boyut] of DOSYALAR) {
    if (await c.match(yol)) { alinan += boyut; ilerle(alinan / toplam); continue; }
    const r = await fetch(yol, { cache: "no-cache" }); if (!r.ok || !r.body) throw new Error(`${yol}: ${r.status}`);
    const rd = r.body.getReader(), parca = []; let bu = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parca.push(value); bu += value.length; ilerle(Math.min(1, (alinan + Math.min(bu, boyut)) / toplam)); }
    await c.put(yol, new Response(new Blob(parca), { headers: { "content-type": r.headers.get("content-type") || "application/octet-stream" } }));
    alinan += boyut;
  }
  ilerle(1);
}
export async function sil() { try { await caches.delete(ONBELLEK); } catch { /* yok */ } }

export class Noral {
  constructor() { this.w = null; this.hazir = false; this.yukleniyor = null; this.no = 0; this.bekle = new Map(); this.onbellek = new Map(); this.rtf = null; this.ctx = null; this.kaynak = null; this.kazan = null; }
  /** Worker'ı açıp modeli yükler (kurulu olmalı). Söz hazır olunca çözülür. */
  hazirla() {
    if (this.yukleniyor) return this.yukleniyor;
    return (this.yukleniyor = new Promise((coz, red) => {
      try { this.w = new Worker("ses/worker.js"); } catch (e) { red(e); return; }
      this.w.onerror = (e) => { red(new Error(e.message || "worker")); this.hazir = false; };
      this.w.onmessage = ({ data }) => {
        if (data.type === "ready") { this.hazir = true; coz(); }
        else if (data.type === "error" && data.id == null) red(new Error(data.message)); // yükleme hatası: yoksa hazirla() sonsuza dek bekler
        else if (data.type === "done" || data.type === "error") { const b = this.bekle.get(data.id); this.bekle.delete(data.id); if (b) data.type === "done" ? b.coz(data) : b.red(new Error(data.message)); }
      };
      this.w.postMessage({ type: "load" });
    }).catch((e) => { this.yukleniyor = null; throw e; }));
  }
  /** Metin → {ses: Float32Array, sr, sureMs, rtf}; aynı metin bellekte önbellekli (yönlendirmede sonraki anonslar önceden üretilir). */
  uret(metin, voice = 0, hiz = 1) {
    const k = `${voice}|${hiz}|${metin}`; if (this.onbellek.has(k)) { const v = this.onbellek.get(k); this.onbellek.delete(k); this.onbellek.set(k, v); return v; }
    const p = new Promise((coz, red) => { const id = ++this.no; this.bekle.set(id, { coz, red }); this.w.postMessage({ type: "speak", id, text: metin, voice, speed: hiz }); })
      .then((d) => { const sure = d.audio.length / d.sampleRate * 1000; const rtf = d.modelMs / sure; this.rtf = this.rtf == null ? rtf : this.rtf * 0.5 + rtf * 0.5; return { ses: d.audio, sr: d.sampleRate, sureMs: sure, rtf, modelMs: d.modelMs }; });
    this.onbellek.set(k, p); if (this.onbellek.size > 8) this.onbellek.delete(this.onbellek.keys().next().value);
    p.catch(() => this.onbellek.delete(k));
    return p;
  }
  yavasMi() { return this.rtf != null && this.rtf > YAVAS_RTF; }
  /** iOS: kullanıcı dokunuşunda çağrılmalı. */
  kilitAc() { try { this.ctx ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); this.ctx.resume?.(); } catch { /* ses yok */ } }
  cal(ses, sr, duzey, bitince) {
    this.durdur(); this.kilitAc(); if (!this.ctx) { bitince?.(); return; }
    const b = this.ctx.createBuffer(1, ses.length, sr); b.copyToChannel(ses, 0);
    const s = this.ctx.createBufferSource(); s.buffer = b; const g = this.ctx.createGain(); g.gain.value = duzey ?? 1; s.connect(g).connect(this.ctx.destination);
    s.onended = () => { if (this.kaynak === s) this.kaynak = null; bitince?.(); }; this.kaynak = s; s.start();
  }
  durdur() { const s = this.kaynak; this.kaynak = null; if (s) { s.onended = null; try { s.stop(); } catch { /* bitmiş */ } } }
}
