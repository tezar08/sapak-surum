// Gerçek yol yüzeyinin haritaya çizimi: tek dolgu katmanı (sıra z ile), kısa 3B parçalar ve zemindeki yolların metre genişliği. Geometri yol.js'ten gelir.
// Rota her yakınlıkta mavidir (çizgi --p-rota, burada halı); halı ile asfalt arası en az 3:1, oklar halıya karşı en az 6:1.
export const YOL_RENK = {
  acik: { golge: "rgba(30,34,26,0.30)", kenar: "#c9cbc2", asfalt: "#4a4c4b", uzak: "#a2a59c", cizgi: "#ffffff", hali: "#54a9f8", hayalet: "rgba(84,169,248,0.72)", yogun: ["#f0a01e", "#d3222a", "#8c1016"], git: "#0b1a2b", uc: "#d9730d" },
  koyu: { golge: "rgba(0,0,0,0.5)", kenar: "#41453f", asfalt: "#363936", uzak: "#2b2e2b", cizgi: "#c2c4bb", hali: "#4a93e2", hayalet: "rgba(74,147,226,0.75)", yogun: ["#e79a22", "#cf2a30", "#8f1118"], git: "#061220", uc: "#d9730d" },
};
const PXM = 512 / (40075016.686 * Math.cos(41 * Math.PI / 180)); // z0'da 1 metrenin piksel karşılığı (41° enlem; Türkiye içinde sapma < %4)
/** Halının rengi trafiğe göre: açık yolda mavi, yavaşta turuncu, yoğunda kırmızı, tıkalıda koyu kırmızı (kırmızılar asfalta yakın: beyaz kenar ve beyaz okla ayrışır). */
const duzey = (bos, l) => ["match", ["get", "d"], 1, l[0], 2, l[1], 3, l[2], bos], saydam = (r) => r + "bf";
/** Metre genişliğini zoom'a çeviren ifade. */
const metre = (w) => ["interpolate", ["exponential", 2], ["zoom"], 14, ["*", w, PXM * 2 ** 14], 22, ["*", w, PXM * 2 ** 22]];
const BINA_M = 6, YUZEY_Z = 16, BOS = { type: "FeatureCollection", features: [] }, KATMAN = ["zemin-kenar", "zemin-yol", "yol-alan", "yol-dikme"];
const BUYUK = ["motorway", "trunk", "primary", "secondary", "tertiary"], KUCUK = ["minor", "service", "busway"];
const zeminSuz = (ayrinti) => ["all", ["==", ["geometry-type"], "LineString"], ["!=", ["get", "brunnel"], "tunnel"], ["in", ["get", "class"], ["literal", ayrinti ? KUCUK : [...BUYUK, ...KUCUK]]]];
const asil = new Map(); // katman → sürüş dışındaki değerleri (her stil yüklenişinde sıfırlanır)

/** Yol katmanlarını kurar (sürüş dışında gizli, boş). altina: üstünde kalacak katman (bina). kaynak: harita karolarının kaynağı. */
export function yolKur(m, koyu, altina, kaynak = "openmaptiles") {
  asil.clear(); const R = YOL_RENK[koyu ? "koyu" : "acik"], gizli = { visibility: "none" }, uc = { "line-cap": "round", "line-join": "round" };
  const rampa = (a, b) => ["case", ["==", ["get", "ramp"], 1], a, b], w = ["match", ["get", "class"], "motorway", rampa(4.4, 11), "trunk", rampa(4.4, 10.5), "primary", rampa(4.2, 7.4), "secondary", 7, "tertiary", 6.2, "minor", 5.2, "service", 3.4, 3];
  for (const [id, renk, en] of [["zemin-kenar", R.kenar, ["+", w, 2]], ["zemin-yol", R.uzak, w]]) m.addLayer({ id, type: "line", source: kaynak, "source-layer": "transportation", minzoom: YUZEY_Z, filter: zeminSuz(false), layout: { ...gizli, ...uc }, paint: { "line-color": renk, "line-width": metre(en) } }, altina);
  for (const ad of ["yol-alan", "yol-dikme"]) m.addSource(ad, { type: "geojson", data: BOS, maxzoom: 17, tolerance: 0, buffer: 16 });
  m.addLayer({ id: "yol-alan", type: "fill", source: "yol-alan", minzoom: YUZEY_Z, layout: { ...gizli, "fill-sort-key": ["get", "z"] },
    paint: { "fill-antialias": false, "fill-color": ["match", ["get", "t"], "golge", R.golge, "kenar", R.kenar, ["asfalt", "ic", "burun"], ["interpolate", ["linear"], ["get", "k"], 0, R.uzak, 1, R.asfalt], ["cizgi", "serit", "yon", "tarama"], R.cizgi, "hali", duzey(R.hali, R.yogun), "halikenar", "#ffffff", "hayalet", duzey(R.hayalet, R.yogun.map(saydam)), "git", ["case", ["==", ["get", "beyaz"], 1], "#ffffff", R.git], R.uzak] } }, altina);
  m.addLayer({ id: "yol-dikme", type: "fill-extrusion", source: "yol-dikme", minzoom: YUZEY_Z, layout: gizli, paint: { "fill-extrusion-color": R.uc, "fill-extrusion-height": ["get", "h"], "fill-extrusion-opacity": 1 } }, altina);
}
/** Sürüş görünümü (yalnız yakından, YUZEY_Z ve üstü): yollar gerçek genişlikte, stilin kendi yol çizgileri, dere çizgileri ve yere yatan adları yok; uzaktan bakışta bildiğimiz harita kalır. Bina yolu kapatmaz (en çok BINA_M). Kapanınca hepsi eski değerine döner. */
export function yolMod(m, acik) {
  if (acik) for (const l of m.getStyle()?.layers ?? []) {
    if (asil.has(l.id)) continue; const kat = l["source-layer"];
    if (/^(transportation_name|waterway|water_name)$/.test(kat) || (kat === "transportation" && l.type === "line" && !/^zemin-|rail/.test(l.id))) { asil.set(l.id, { z: [l.minzoom ?? 0, l.maxzoom ?? 24] }); m.setLayerZoomRange(l.id, l.minzoom ?? 0, Math.min(l.maxzoom ?? 24, YUZEY_Z)); }
    else if (l.id === "bina-cati") { asil.set(l.id, { g: m.getLayoutProperty(l.id, "visibility") ?? "visible" }); m.setLayoutProperty(l.id, "visibility", "none"); } // bina kısalınca eski çatı havada kalmasın
    else if (l.type === "fill-extrusion" && kat === "building") { asil.set(l.id, { h: l.paint?.["fill-extrusion-height"], b: l.paint?.["fill-extrusion-base"], o: l.paint?.["fill-extrusion-opacity"] ?? 1 });
      m.setPaintProperty(l.id, "fill-extrusion-height", ["min", BINA_M, ["coalesce", ["get", "render_height"], 6]]); m.setPaintProperty(l.id, "fill-extrusion-base", ["min", BINA_M, ["coalesce", ["get", "render_min_height"], 0]]); }
  }
  else { for (const [id, o] of asil) if (o.z) m.setLayerZoomRange(id, ...o.z); else if (o.g) m.setLayoutProperty(id, "visibility", o.g); else { m.setPaintProperty(id, "fill-extrusion-height", o.h); m.setPaintProperty(id, "fill-extrusion-base", o.b); m.setPaintProperty(id, "fill-extrusion-opacity", o.o); } asil.clear(); yolYaz(m, null); }
  for (const id of KATMAN) m.setLayoutProperty(id, "visibility", acik ? "visible" : "none");
}
/** Dönüş yaklaşınca binalar saydamlaşır: rota ve sapak arkasında kalmaz. Yalnız eşik geçilince yazılır. */
export function binaSaydam(m, saydam) { for (const [id, o] of asil) if ("h" in o && o.saydam !== saydam && m.getLayer(id)) { o.saydam = saydam; m.setPaintProperty(id, "fill-extrusion-opacity", saydam ? 0.28 : o.o); } }
/** Gelen yüzey: { url ya da alan (dolgu), dikme, ayrinti }. ayrinti: büyük yollar yüzeyden çizilir, harita karosundakiler gizlenir. null: temizle. */
export function yolYaz(m, y) {
  m.getSource("yol-alan")?.setData(y?.url ?? y?.alan ?? BOS); m.getSource("yol-dikme")?.setData(y?.dikme ?? BOS);
  for (const id of ["zemin-kenar", "zemin-yol"]) if (m.getLayer(id)) m.setFilter(id, zeminSuz(!!y?.ayrinti));
}
/** Yüzey varken rota çizgisi yalnız uzaktan bakışta (genel görünüm) çizilir. */
export function rotaCizgisi(m, yuzeyVar) { for (const id of ["alt-kenar", "alt", "alt-nokta", "rota-hale", "rota-kenar", "rota", "rota-yogun", "alt-yogun", "rota-orta", "rota-serit", "rota-nokta", "trafik"]) if (m.getLayer(id)) m.setLayerZoomRange(id, 0, yuzeyVar ? YUZEY_Z : 24); }
