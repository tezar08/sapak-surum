// Harita sahnesi: OpenFreeMap liberty üstüne onaylı palet (açık = r4, koyu = gece) ve 3B bina.
// Gecede pencere ışığı yok (2026-12-27): duvar koyu, çatı bir ton açık, yüksek bina zeminden biraz daha ayrışır; yol ve yazı öne çıkar.
export const PALET = {
  acik: { zemin: "#e2e4da", yol: "#ffffff", yolK: "#bdc2b6", ray: "#aeb1a9", su: "#62a6bd", park: "#a5c985", bina: "#f6f3ea" },
  koyu: { zemin: "#1e211f", yol: "#73766f", yolK: "#262925", yolT: "#484b46", ray: "#383b37", su: "#143a49", park: "#28402a", bina: "#343833", duvar: ["#282c2c", "#30353a"], cati: ["#363b3c", "#454c53"] },
};
const YUK = ["max", 3, ["coalesce", ["get", "render_height"], 12]], ALT = ["coalesce", ["get", "render_min_height"], 0], TAVAN = ["max", YUK, ["+", ALT, 1]], boyla = ([a, b]) => ["interpolate", ["linear"], YUK, 8, a, 60, b];

/** Stil yüklenince: renkler + 3B bina. */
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
      if (koyu && /^highway-name/.test(id)) for (const [k, v] of [["color", "#d9dbd2"], ["halo-color", "#1e211f"], ["halo-width", 1.6], ["halo-blur", 0]]) m.setPaintProperty(id, "text-" + k, v); // stilin gri yazısı koyu yolda okunmuyordu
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
  for (const [k, v] of [["height", TAVAN], ["base", ALT], ["color", boyla(R.duvar)]]) m.setPaintProperty(ana, "fill-extrusion-" + k, v); // çatı binanın HEMEN üstünde: harita yazıları ve rota altında kalmaz
  m.addLayer({ id: "bina-cati", type: "fill-extrusion", source: "openmaptiles", "source-layer": "building", minzoom: 14, ...(f ? { filter: f } : {}), layout: { visibility: bina3b ? "visible" : "none" }, paint: { "fill-extrusion-color": boyla(R.cati), "fill-extrusion-base": TAVAN, "fill-extrusion-height": ["+", TAVAN, 0.4], "fill-extrusion-vertical-gradient": false } }, kat[i + 1]?.id);
}
/** 3B bina anahtarı: bina ve çatı birlikte. */
export function bina3bAc(m, acik) {
  for (const l of m.getStyle().layers) { // stilin kendi 3B katmanı (building-3d) dahil
    if (l.type === "fill-extrusion") m.setLayoutProperty(l.id, "visibility", acik ? "visible" : "none");
    else if (/building/.test(l.id) && l.type === "fill") m.setLayoutProperty(l.id, "visibility", acik ? "none" : "visible");
  }
}
