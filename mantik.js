// Saf mantık (DOM/harita yok; birim testlenir).
/** Rota çizgisi GeoJSON'u. Rota yoksa (canlı mod, hedef seçilmedi) boş koleksiyon: hiçbir şey çizilmez. */
export const cizgiVeri = (nokta) => nokta && nokta.length >= 2
  ? { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: nokta.map(([la, lo]) => [lo, la]) } }] }
  : { type: "FeatureCollection", features: [] };
/** MapLibre kamera olayı kullanıcıdan mı? Programatik easeTo/fitBounds olaylarında originalEvent yoktur. */
export const kullaniciJesti = (e) => !!(e && e.originalEvent);
