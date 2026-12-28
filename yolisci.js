// Yol yüzeyi işçisi (ayrı iş parçacığı): yol karolarını indirir ve aracın çevresindeki pencereyi kurar; harita ve arayüz bu hesapta takılmaz.
// Gelen: { t: "rota", no, nokta: Float64Array [enlem, boylam, …], man: [{ m, seritler }] }, yogun: [{ bas, son, d }] } · { t: "yogun", no, yogun } (taze trafik) · { t: "pencere", no, m }. Giden: { t: "pencere", no, url (dolgu GeoJSON'u), dikme, iz, ayrinti, yol, sure } · { t: "hata", no, hata }.
import "./vendor/core.js"; // çekirdeğin rota oturtucusu (self.core)
import { yollariAc } from "./yol.js";
import { pencereKur, kumul, rotaYer, karolar, rotaKarolari, MERKEZ_M } from "./yolpencere.js";
import { esle } from "./yolesle.js";

const BELLEK = 9, bellek = new Map(), url = []; // açılmış karolar (en son kullanılan sonda), verilmiş dolgu adresleri
let R = null, istek = 0, M = null, sorgu = null, D = null;
/** Karo dizini; alınamazsa sonraki pencerede yeniden istenir. */
const hazir = () => (M ? Promise.resolve() : (sorgu ??= fetch("yol/manifest.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((m) => { sorgu = null; if (m?.karo) M = { surum: m.surum, karo: new Set(m.karo) }; })));
const depo = () => (D ??= (async () => { if (!globalThis.caches) return null; const ad = `yol-${M.surum}`; for (const k of await caches.keys()) if (k.startsWith("yol-") && k !== ad) await caches.delete(k); return caches.open(ad); })().catch(() => null));
hazir();

/** Karo yanıtı: önce telefondaki kayıt, sonra ağ. */
async function al(ad) { const u = `yol/${M.surum}/${ad}.json`, c = await depo(), v = await c?.match(u); if (v) return v; const r = await fetch(u); if (!r.ok) throw new Error(`${ad}: ${r.status}`); await c?.put(u, r.clone()).catch(() => {}); return r; }
async function karo(ad) { let y = bellek.get(ad); bellek.delete(ad); y ??= yollariAc(await (await al(ad)).json()); bellek.set(ad, y); if (bellek.size > BELLEK) bellek.delete(bellek.keys().next().value); return y; }

async function pencere({ no, m }) {
  await hazir(); if (R?.no !== no) return; const t0 = performance.now(), n = ++istek, r = R, adlar = M ? karolar(rotaYer(r.nokta, r.k, m + MERKEZ_M)).filter((a) => M.karo.has(a)) : [];
  const l = await Promise.all(adlar.map((a) => karo(a).catch(() => null))); if (n !== istek || R !== r) return;
  const yollar = l.length && l.every(Boolean) ? [...new Map(l.flat().map((y) => [y.id, y])).values()] : [], ortak = { nokta: r.nokta, k: r.k, m, man: r.man, yogun: r.yogun, esle, okYer: r.okYer };
  let p = pencereKur({ ...ortak, yollar }); const ayrinti = !!p && p.yol >= 0.5; if (!ayrinti && yollar.length) p = pencereKur({ ...ortak, yollar: [] }); if (!p) return; // rota yol verisine oturmuyorsa yanlış kol gösterilmez: yalnız rotanın kendisi
  r.okYer = p.okYer; const u = URL.createObjectURL(new Blob([JSON.stringify(p.alan)], { type: "application/json" })); url.push(u); while (url.length > 3) URL.revokeObjectURL(url.shift());
  postMessage({ t: "pencere", no, m, url: u, dikme: p.dikme, iz: p.iz, levha: p.levha, ayrinti, yol: p.yol, sure: Math.round(performance.now() - t0) });
  if (!r.indi && M) { r.indi = true; for (const a of rotaKarolari(r.nokta, r.k)) if (M.karo.has(a)) { if (R !== r) return; await al(a).then((v) => v.body?.cancel()).catch(() => {}); } } // rotanın kalanı: çekmeyen yerde de yol görünsün
}
onmessage = ({ data: d }) => {
  if (d.t === "rota") { const nokta = []; for (let i = 0; i < d.nokta.length; i += 2) nokta.push([d.nokta[i], d.nokta[i + 1]]); R = { no: d.no, nokta, k: kumul(nokta), man: d.man, yogun: d.yogun, okYer: null }; }
  else if (d.t === "yogun") { if (R?.no === d.no) R.yogun = d.yogun; }
  else pencere(d).catch((e) => postMessage({ t: "hata", no: d.no, hata: String(e?.stack ?? e).slice(0, 300) }));
};
