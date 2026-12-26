// Harita sahnesi: OpenFreeMap liberty üstüne onaylı palet (açık = r4, koyu = gece), 3B bina, ağaç ve (koyuda) pencere ışığı.
// Kaynak: tasarim/araclar/harita-sahne/index.html (aynı palet, aynı üretim). Performans: ağaç/ışık katmanı minzoom 15, veri yalnız z>=15'te üretilir.
export const PALET = {
  acik: { zemin: "#d9dfdf", yol: "#ffffff", yolK: "#c9d1d6", ray: "#b3bbc1", su: "#3f9fe4", park: "#a6d56e", bina: "#f4f5f8", agac: ["#5aa83f", "#71c04d", "#93d667"], pencere: null },
  koyu: { zemin: "#12171b", yol: "#8a9098", yolK: "#1c2126", yolT: "#5b6169", ray: "#343b42", su: "#021c30", park: "#183416", bina: "#363b42", agac: ["#14301a", "#1f4620", "#2e5f27"], pencere: "#ffc65c" },
};
export const SAHNE_MIN_ZOOM = 15;
// 2026-12-14: ağaçlar kaldırıldı ("çok kötü duruyor, ne nerede belli değil") — sade 3B harita stiline geçilene dek üretim 0.
const AGAC_MAX = 0, PENCERE_MAX = 4000;
const PY = { olas: 0.2, yuk: 2.2, gen: 2.8, cik: 0.4 };

/** Stil yüklenince: renkler + 3B bina + ağaç/pencere katmanları (boş kaynak; veri sahneUret ile gelir). */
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
  m.setLight({ anchor: "viewport", color: "#ffffff", intensity: 0.45, position: koyu ? [1.15, 210, 30] : [1.4, 210, 35] });
  m.addSource("agac", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addSource("pencere", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addLayer({ id: "agac-tac", type: "fill-extrusion", source: "agac", minzoom: SAHNE_MIN_ZOOM, layout: { visibility: bina3b ? "visible" : "none" },
    paint: { "fill-extrusion-color": ["match", ["get", "t"], 0, R.agac[0], 1, R.agac[1], R.agac[2]], "fill-extrusion-base": ["get", "b"], "fill-extrusion-height": ["get", "h"], "fill-extrusion-vertical-gradient": true, "fill-extrusion-opacity": 1 } });
  if (koyu && R.pencere) m.addLayer({ id: "pencere", type: "fill-extrusion", source: "pencere", minzoom: SAHNE_MIN_ZOOM, layout: { visibility: bina3b ? "visible" : "none" },
    paint: { "fill-extrusion-color": R.pencere, "fill-extrusion-base": ["get", "b"], "fill-extrusion-height": ["get", "h"], "fill-extrusion-vertical-gradient": false, "fill-extrusion-opacity": 1 } });
}
/** 3B bina anahtarı: bina, ağaç ve pencere birlikte. */
export function bina3bAc(m, acik) {
  for (const l of m.getStyle().layers) { // stilin kendi 3B katmanı (building-3d) dahil
    if (l.type === "fill-extrusion") m.setLayoutProperty(l.id, "visibility", acik ? "visible" : "none");
    else if (/building/.test(l.id) && l.type === "fill") m.setLayoutProperty(l.id, "visibility", acik ? "none" : "visible");
  }
}

// ---- veri üretimi (sabit tohum: aynı kadraj aynı ağaç) ----
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function icinde(p, h) { let c = false; for (let i = 0, j = h.length - 1; i < h.length; j = i++) { const a = h[i], b = h[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
const poliIc = (p, pol) => icinde(p, pol[0]) && !pol.slice(1).some((h) => icinde(p, h));
const halkalar = (g) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
function kutu(r) { const a = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of r) { a[0] = Math.min(a[0], x); a[1] = Math.min(a[1], y); a[2] = Math.max(a[2], x); a[3] = Math.max(a[3], y); } return a; }
function sekizgen(c, rm, KX, KY) { const r = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; r.push([c[0] + Math.cos(a) * rm / KX, c[1] + Math.sin(a) * rm / KY]); } r.push(r[0]); return [r]; }

/** Görünür kadraj için ağaç (park/orman/cadde) ve pencere verisini üretir. z < SAHNE_MIN_ZOOM ise hiçbir şey yapmaz. Dönüş: {agac, pencere} sayıları. */
export function sahneUret(m, koyu) {
  if (m.getZoom() < SAHNE_MIN_ZOOM || !m.getSource("agac")) return null;
  const R = PALET[koyu ? "koyu" : "acik"];
  const lat = m.getCenter().lat, KY = 111320, KX = 111320 * Math.cos(lat * Math.PI / 180);
  const binalar = [], kova = new Map(), H = 0.0008, anah = (x, y) => Math.floor(x / H) + ":" + Math.floor(y / H), gorulen = new Set();
  for (const f of m.querySourceFeatures("openmaptiles", { sourceLayer: "building" })) for (const pol of halkalar(f.geometry)) {
    const k = kutu(pol[0]), imza = k.map((v) => v.toFixed(6)).join(); if (gorulen.has(imza)) continue; gorulen.add(imza);
    const b = { pol, k, h: +(f.properties.render_height || 12), b0: +(f.properties.render_min_height || 0) }; binalar.push(b);
    for (let x = Math.floor(k[0] / H); x <= Math.floor(k[2] / H); x++) for (let y = Math.floor(k[1] / H); y <= Math.floor(k[3] / H); y++) { const a = x + ":" + y; (kova.get(a) || kova.set(a, []).get(a)).push(b); }
  }
  const binada = (p, pay) => (kova.get(anah(p[0], p[1])) || []).some((b) => p[0] >= b.k[0] - pay && p[0] <= b.k[2] + pay && p[1] >= b.k[1] - pay && p[1] <= b.k[3] + pay && poliIc(p, b.pol));
  const rnd = rng(20261214), agaclar = [], tut = new Set();
  const sular = []; for (const f of m.querySourceFeatures("openmaptiles", { sourceLayer: "water" })) for (const pol of halkalar(f.geometry)) sular.push({ pol, k: kutu(pol[0]) });
  const suda = (p) => sular.some((s) => p[0] >= s.k[0] && p[0] <= s.k[2] && p[1] >= s.k[1] && p[1] <= s.k[3] && poliIc(p, s.pol));
  const cv = m.getCanvas(), W = cv.clientWidth, Hc = cv.clientHeight, ks = [[0, 0], [W, 0], [0, Hc], [W, Hc]].map((q) => m.unproject(q));
  const VK = [Math.min(...ks.map((c) => c.lng)), Math.min(...ks.map((c) => c.lat)), Math.max(...ks.map((c) => c.lng)), Math.max(...ks.map((c) => c.lat))];
  const ekranda = (p) => { const q = m.project(p); return q.x > -40 && q.x < W + 40 && q.y > -40 && q.y < Hc + 40; };
  const ekle = (p, olcek) => { const a = Math.round(p[0] * 2e4) + ":" + Math.round(p[1] * 2e4); if (tut.has(a) || !ekranda(p) || binada(p, 0) || suda(p)) return; tut.add(a); agaclar.push([p, olcek]); };
  const yesil = [...m.querySourceFeatures("openmaptiles", { sourceLayer: "park" }).map((f) => [f, 0.5]),
    ...m.querySourceFeatures("openmaptiles", { sourceLayer: "landcover" }).map((f) => [f, { wood: 0.8, forest: 0.8, grass: 0.22, scrub: 0.4 }[f.properties.class] || 0])];
  for (const [f, ol] of yesil) { if (!ol) continue; for (const pol of halkalar(f.geometry)) {
    const k0 = kutu(pol[0]), ax = 12 / KX, ay = 12 / KY, k = [Math.max(k0[0], VK[0]), Math.max(k0[1], VK[1]), Math.min(k0[2], VK[2]), Math.min(k0[3], VK[3])];
    if (k[0] > k[2] || k[1] > k[3] || (k[2] - k[0]) / ax * (k[3] - k[1]) / ay > 40000) continue;
    for (let x = k[0]; x <= k[2]; x += ax) for (let y = k[1]; y <= k[3]; y += ay) { const p = [x + (rnd() - .5) * ax, y + (rnd() - .5) * ay]; if (rnd() < ol && poliIc(p, pol)) ekle(p, 0.8 + rnd() * 0.6); } } }
  for (const f of m.querySourceFeatures("openmaptiles", { sourceLayer: "transportation" })) {
    if (!/minor|tertiary|secondary/.test(f.properties.class || "")) continue;
    const hatlar = f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.type === "MultiLineString" ? f.geometry.coordinates : [];
    for (const h of hatlar) for (let i = 1; i < h.length; i++) { const [a, b] = [h[i - 1], h[i]], dx = (b[0] - a[0]) * KX, dy = (b[1] - a[1]) * KY, L = Math.hypot(dx, dy); if (L < 1) continue;
      const nx = -dy / L, ny = dx / L; for (let s = rnd() * 28; s < L; s += 28) for (const yan of [-1, 1]) if (rnd() < 0.32) { const t = s / L; ekle([a[0] + (b[0] - a[0]) * t + yan * nx * 7 / KX, a[1] + (b[1] - a[1]) * t + yan * ny * 7 / KY], 0.7 + rnd() * 0.4); } }
  }
  const AF = [];
  for (const [p, o] of agaclar.slice(0, AGAC_MAX)) { const t = Math.floor(rnd() * 3), r = 3.6 * o;
    AF.push({ type: "Feature", properties: { t, b: 1.5 * o, h: 8 * o }, geometry: { type: "Polygon", coordinates: sekizgen(p, r, KX, KY) } });
    AF.push({ type: "Feature", properties: { t: Math.min(2, t + 1), b: 8 * o, h: 10.5 * o }, geometry: { type: "Polygon", coordinates: sekizgen(p, r * 0.62, KX, KY) } }); }
  m.getSource("agac").setData({ type: "FeatureCollection", features: AF });
  let pencere = 0;
  if (koyu && R.pencere) { const PF = [], pr = rng(7);
    for (const b of binalar) { if (!ekranda([b.k[0], b.k[1]])) continue; const r = b.pol[0]; for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], c = r[i], dx = (c[0] - a[0]) * KX, dy = (c[1] - a[1]) * KY, L = Math.hypot(dx, dy); if (L < 3) continue;
      const ux = dx / L, uy = dy / L; let nx = uy, ny = -ux; const orta = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (poliIc([orta[0] + nx * 0.6 / KX, orta[1] + ny * 0.6 / KY], b.pol)) { nx = -nx; ny = -ny; }
      for (let s = 1.5; s < L - 2.4; s += 3.4) for (let z = b.b0 + 2; z < b.h - 1.8; z += 3.1) { if (pr() > PY.olas) continue;
        const p = (d, n) => [a[0] + (ux * (s + d) + nx * n) / KX, a[1] + (uy * (s + d) + ny * n) / KY];
        PF.push({ type: "Feature", properties: { b: z, h: z + PY.yuk }, geometry: { type: "Polygon", coordinates: [[p(0, -0.1), p(PY.gen, -0.1), p(PY.gen, PY.cik), p(0, PY.cik), p(0, -0.1)]] } }); } } }
    pencere = Math.min(PF.length, PENCERE_MAX); m.getSource("pencere").setData({ type: "FeatureCollection", features: PF.slice(0, PENCERE_MAX) }); }
  return { agac: Math.min(agaclar.length, AGAC_MAX), pencere };
}
