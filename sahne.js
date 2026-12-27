// Harita sahnesi: OpenFreeMap liberty üstüne onaylı palet (açık = r4, koyu = gece), 3B bina ve gece ışıklı bina cephesi.
// Cephe dokusu Blender'da üretildi (tasarim/binalar-2026-12-15/uret_cephe.py): 4 bina tipi yan yana, her karo 32 m × 32 m (8 pencere × 10 kat), kesintisiz döşenir.
export const PALET = {
  acik: { zemin: "#e2e4da", yol: "#ffffff", yolK: "#bdc2b6", ray: "#aeb1a9", su: "#62a6bd", park: "#a5c985", bina: "#f6f3ea" },
  koyu: { zemin: "#1e211f", yol: "#73766f", yolK: "#262925", yolT: "#484b46", ray: "#383b37", su: "#143a49", park: "#28402a", bina: "#343833" },
};
const KAT = 3.2, TIP = 4, KARO = 256;
// Desen ekran pikseliyle ölçeklenir ve her tam yakınlıkta ikiye katlanır; metre sabit kalsın diye aynı karo her yakınlığa ayrı pixelRatio ile girer.
const KADEME = [[14, 32], [15, 64], [16, 128], [17, 256], [18, 256], [19, 256]]; // [yakınlık, doku pikseli]; küçük boylar mipmap yerine geçer
const yuk = ["*", KAT, ["max", 1, ["round", ["/", ["coalesce", ["get", "render_height"], 12], KAT]]]], alt = ["*", KAT, ["round", ["/", ["coalesce", ["get", "render_min_height"], 0], KAT]]], tavan = ["max", yuk, ["+", alt, KAT]]; // kat çizgisine yuvarla: pencere ortadan kesilmez
const tek = ["==", ["%", ["floor", ["/", ["to-number", ["id"], 0], 10]], 2], 0], tip = ["case", [">=", yuk, 48], "4", [">=", yuk, 28], ["case", tek, "3", "4"], [">=", yuk, 19], ["case", tek, "3", "2"], ["case", tek, "1", "2"]]; // yüksek bina ofis, alçak konut; aynı boydakiler kimlikle ayrışır
const cephe = (z) => ["image", ["concat", "cephe-", tip, "-" + z]];
// MapLibre 5.24: veri güdümlü desende geçiş iki komşu yakınlığın karosunu karıştırır, pencere boyu oynar. Geçiş "bitmiş" sayılır (GECIS) ve ifade bir kademe kaydırılır.
const DESEN = ["step", ["zoom"], cephe(14), ...KADEME.slice(1).flatMap(([z]) => [z - 1, cephe(z)])], GECIS = { fromScale: 2, toScale: 1, t: 1 };
function kucult(d, n, h) { // tam bölünen kutu ortalaması: döşeme kenarı bozulmaz
  const o = new Uint8ClampedArray(h * h * 4), k = n / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let c = 0; c < 4; c++) { let t = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) t += d[((y * k + j) * n + x * k + i) * 4 + c]; o[(y * h + x) * 4 + c] = t / (k * k); }
  return { width: h, height: h, data: o };
}
/** Gece cephesi: ışıklı pencereler duvarda, çatı düz. Doku gelmezse binalar düz renk kalır. */
async function geceCephesi(m, ana) {
  const b = await createImageBitmap(await (await fetch("./doku/cephe-gece.webp")).blob()), tuval = document.createElement("canvas"); tuval.width = KARO * TIP; tuval.height = KARO;
  const g = tuval.getContext("2d", { willReadFrequently: true }); g.drawImage(b, 0, 0); const k = m.getLayer(ana); if (!k || !m.getLayer("bina-cati")) return; // bu arada tema değişti
  for (let t = 0; t < TIP; t++) { const d = g.getImageData(t * KARO, 0, KARO, KARO).data; for (const [z, px] of KADEME) { const n = `cephe-${t + 1}-${z}`; if (!m.hasImage(n)) m.addImage(n, kucult(d, KARO, px), { pixelRatio: px / 2 ** (z - 11) }); } }
  k.getCrossfadeParameters = () => GECIS; m.setPaintProperty(ana, "fill-extrusion-pattern", DESEN);
}

/** Stil yüklenince: renkler + 3B bina + gecede ışıklı cephe. */
export function sahneUygula(m, koyu, bina3b = true) {
  const R = PALET[koyu ? "koyu" : "acik"];
  for (const l of m.getStyle().layers) {
    const id = l.id, t = l.type;
    try {
      if (t === "background") m.setPaintProperty(id, "background-color", R.zemin);
      else if (/water/.test(id) && t === "fill") m.setPaintProperty(id, "fill-color", R.su);
      else if (/park|wood|grass|landcover|landuse_park/.test(id) && t === "fill") m.setPaintProperty(id, "fill-color", R.park);
      else if (/landuse|landcover/.test(id) && t === "fill") m.setPaintProperty(id, "fill-color", R.zemin);
      else if (t === "line" && /^tunnel_.*rail|^waterway_tunnel/.test(id)) m.setLayoutProperty(id, "visibility", "none"); // yer altındaki metro ve dere sokak gibi görünmesin
      else if (t === "line" && /rail/.test(id)) m.setPaintProperty(id, "line-color", R.ray);
      else if (t === "line" && /^waterway/.test(id)) m.setPaintProperty(id, "line-color", R.su);
      else if (t === "line" && /^park/.test(id)) m.setPaintProperty(id, "line-color", R.park);
      else if (t === "line" && /^aeroway/.test(id)) m.setPaintProperty(id, "line-color", R.yolK);
      else if (t === "line" && /road|street|highway|bridge|tunnel/.test(id)) m.setPaintProperty(id, "line-color", /casing/.test(id) ? R.yolK : (R.yolT && /minor|service|track|path|pedestrian/.test(id) ? R.yolT : R.yol));
      if (koyu && id === "road_area_pattern") m.setPaintProperty(id, "fill-opacity", 0.25); // MİMAR 1.0.10: yaya alanı beyaz tarama koyuda parlamasın
      if (t === "symbol" && m.getLayoutProperty(id, "text-field")) m.setLayoutProperty(id, "text-field", ["coalesce", ["get", "name:tr"], ["get", "name"]]);
      else if (/building/.test(id) && t === "fill") m.setLayoutProperty(id, "visibility", bina3b ? "none" : "visible");
      if (t === "fill-extrusion") { m.setPaintProperty(id, "fill-extrusion-color", R.bina); m.setPaintProperty(id, "fill-extrusion-opacity", 1); m.setPaintProperty(id, "fill-extrusion-vertical-gradient", true); m.setLayoutProperty(id, "visibility", bina3b ? "visible" : "none"); }
    } catch { /* bu stil katmanında özellik yok: atla */ }
  }
  if (!m.getStyle().layers.some((l) => l.type === "fill-extrusion")) {
    m.addLayer({ id: "bina3b", type: "fill-extrusion", source: "openmaptiles", "source-layer": "building", minzoom: 14, layout: { visibility: bina3b ? "visible" : "none" },
      paint: { "fill-extrusion-color": R.bina, "fill-extrusion-height": ["coalesce", ["get", "render_height"], 12], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 1, "fill-extrusion-vertical-gradient": true } });
  }
  m.setLight({ anchor: "viewport", color: koyu ? "#dfe8ff" : "#fff8ea", intensity: koyu ? 0.35 : 0.22, position: [1.3, 300, 48] });
  if (!koyu) return; const kat = m.getStyle().layers, i = kat.findIndex((l) => l.type === "fill-extrusion"), ana = kat[i].id, f = m.getFilter?.(ana);
  m.setPaintProperty(ana, "fill-extrusion-height", tavan); m.setPaintProperty(ana, "fill-extrusion-base", alt); // çatı binanın HEMEN üstünde: harita yazıları ve rota altında kalmaz
  m.addLayer({ id: "bina-cati", type: "fill-extrusion", source: "openmaptiles", "source-layer": "building", minzoom: 14, ...(f ? { filter: f } : {}), layout: { visibility: bina3b ? "visible" : "none" }, paint: { "fill-extrusion-color": "#2b3037", "fill-extrusion-base": tavan, "fill-extrusion-height": ["+", tavan, 0.5], "fill-extrusion-vertical-gradient": false } }, kat[i + 1]?.id);
  geceCephesi(m, ana).catch(() => {});
}
/** 3B bina anahtarı: bina ve çatı birlikte. */
export function bina3bAc(m, acik) {
  for (const l of m.getStyle().layers) { // stilin kendi 3B katmanı (building-3d) dahil
    if (l.type === "fill-extrusion") m.setLayoutProperty(l.id, "visibility", acik ? "visible" : "none");
    else if (/building/.test(l.id) && l.type === "fill") m.setLayoutProperty(l.id, "visibility", acik ? "none" : "visible");
  }
}
