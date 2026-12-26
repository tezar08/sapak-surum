// Kayıtlı ses: anons cümlesinin virgülle ayrılan her parçası hazır bir kayıttır (liste: core/anons-parcalari.txt, üretim: ses/).
// ses/<kişi>.json = { paket, boyut, atif, parca: { "<metin>": [başlangıç, uzunluk] } }. Paket art arda kısa ses dosyalarıdır; adı içeriğinden gelir (yeni kayıt = yeni ad).
export const ONBELLEK = "ses-bankasi-v1"; // "sapak-" ile başlamaz: uygulama güncellenince silinmez (sw.js)
const ARA_S = 0.08; // parçalar cümle sınırında birleşir; kayıtların kendi baş/son sessizliğine eklenir

/** iOS: Web Audio varsayılan olarak sessiz anahtarına uyar; "playback" türü bunu aşar (desteklenmeyen yerde sessizce geçilir). */
export function sesOturumu(nav) { try { if (nav && "audioSession" in nav && nav.audioSession) nav.audioSession.type = "playback"; } catch { /* desteklenmiyor */ } }

export class Banka {
  constructor() { this.dizin = null; this.blob = null; this.ctx = null; this.calan = []; this.no = 0; this.yukNo = 0; }
  get hazir() { return !!this.blob; }

  /** Telefondaki kayıt hemen kullanılır; dizin başka paket istiyorsa iner ve TAM inince geçilir. İnemezse eldeki kayıt kalır, hata atılır. ilerle(0..1). */
  async yukle(kisi, ilerle = () => {}) {
    const no = ++this.yukNo, yol = `ses/${kisi}.json`, c = await caches.open(ONBELLEK).catch(() => null); // önbellek kapalıysa (özel pencere) kayıt yalnız bellekte
    const eski = await (await c?.match(yol))?.json(), p = eski && await c.match(`ses/${eski.paket}`);
    if (p) { const b = await p.blob(); if (no !== this.yukNo) return; this.dizin = eski; this.blob = b; }
    const getir = async (u) => { const r = await fetch(u, { priority: "low" }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r; };
    const yeni = await (await getir(yol)).json(); if (p && eski.paket === yeni.paket) return;
    const okur = (await getir(`ses/${yeni.paket}`)).body.getReader(), parca = []; let alinan = 0;
    for (;;) { const { done, value } = await okur.read(); if (done) break; parca.push(value); alinan += value.length; if (no !== this.yukNo) return okur.cancel(); ilerle(alinan / yeni.boyut); }
    if (alinan !== yeni.boyut) throw new Error(`${yeni.paket}: ${alinan}/${yeni.boyut} bayt`);
    if (no !== this.yukNo) return;
    this.dizin = yeni; this.blob = new Blob(parca);
    try { await c?.put(`ses/${yeni.paket}`, new Response(this.blob)); await c?.put(yol, new Response(JSON.stringify(yeni)));
      for (const k of await c?.keys() ?? []) if (!k.url.endsWith(yol) && !k.url.endsWith(yeni.paket)) await c.delete(k); } catch { /* depo dolu: bu oturumda bellekten çalar, sonraki açılışta yeniden iner */ }
  }

  /** iOS: kullanıcı dokunuşunda çağrılmalı. */
  kilitAc() { sesOturumu(globalThis.navigator); try { this.ctx ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); this.ctx.resume?.(); } catch { /* ses yok */ } }

  /** Cümlenin kayıtlı parçalarını art arda çalar; kaydı olmayan ek parça (sokak, levha) atlanır.
   *  true = çalıyor ya da bu arada kesildi; false = cümlenin başı kayıtlı değil ya da ses bağlamı kapalı: çağıran cihaz sesine düşer, bitince çağrılmaz. */
  async cal(metin, duzey, bitince) {
    this.durdur(); const no = this.no, yer = metin.split(", ").map((x) => this.dizin?.parca[x]); if (!yer[0]) return false;
    this.kilitAc(); if (!this.ctx) return false;
    if (this.ctx.state !== "running") await Promise.race([this.ctx.resume?.(), new Promise((ok) => setTimeout(ok, 400))]).catch(() => {});
    if (no !== this.no) return true; // beklerken susturuldu ya da yeni cümle geldi: bu cümle çalmaz, cihaz sesine de düşmez
    if (this.ctx.state !== "running") return false;
    const ses = await Promise.all(yer.filter(Boolean).map(async ([b, u]) => this.ctx.decodeAudioData(await this.blob.slice(b, b + u).arrayBuffer())));
    if (no !== this.no) return true;
    const g = this.ctx.createGain(); g.gain.value = duzey ?? 1; g.connect(this.ctx.destination);
    let t = this.ctx.currentTime;
    this.calan = ses.map((b) => { const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start(t); t += b.duration + ARA_S; return s; });
    this.calan.at(-1).onended = () => { this.calan = []; bitince?.(); };
    return true;
  }
  durdur() { this.no++; const l = this.calan; this.calan = []; for (const s of l) { s.onended = null; try { s.stop(); } catch { /* bitmiş */ } } }
}
