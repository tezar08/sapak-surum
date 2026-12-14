// TomTom yanıt ayrıştırıcısı: app/rota/TomTomSaglayici.kt (RotaCozucu.tomtom) ile AYNI alan eşlemesi (Android'in JS aynası).
// Ortak core'a taşınmadı: ayrıştırma JSON/ağ katmanıdır, sürüş kararı değil; core'a dokunmak Android işini bölerdi.
const sayi = (v) => (Number.isFinite(v) ? Math.trunc(v) : 0);
const turu = (m) => (m.startsWith("ARRIVE") ? "varis" : m.includes("RIGHT") ? "sag" : m.includes("LEFT") ? "sol" : "duz"); // ARRIVE_LEFT/RIGHT varış
const etiketsiz = (s) => String(s ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); // instructionsType=tagged mesajı

/** Bölüm noktası [startPointIndex, endPointIndex] rotanın TÜM noktalarına göre; talimatın pointIndex'i ile aynı eksen. */
const bolumBul = (bolumler, tur, pi) => bolumler.find((b) => b.sectionType === tur && pi >= (b.startPointIndex ?? 0) && pi <= (b.endPointIndex ?? -1));

export function rotalariCoz(j) {
  const dizi = j?.routes;
  if (!Array.isArray(dizi)) throw new Error("Rota yanıtı anlaşılamadı.");
  const liste = dizi.map((r, i) => {
    const nokta = (r.legs ?? []).flatMap((l) => (l.points ?? []).map((p) => [p.latitude, p.longitude]));
    const bolumler = r.sections ?? [];
    const manevralar = (r.guidance?.instructions ?? []).map((o) => {
      const m = String(o.maneuver ?? ""), pi = o.pointIndex ?? -1;
      const serit = bolumBul(bolumler, "LANES", pi)?.lanes?.map((x) => ({ yonler: x.directions ?? [], izlenen: x.follow || null }));
      return {
        tur: turu(m), sokak: o.street || etiketsiz(o.message), mesafeM: sayi(o.routeOffsetInMeters), kod: m,
        levha: o.signpostText ?? "", cikisNo: o.exitNumber ?? "", kavsak: sayi(o.roundaboutExitNumber),
        seritler: serit ?? [], otoyol: !!bolumBul(bolumler, "MOTORWAY", pi),
      };
    });
    const sinirlar = bolumler.filter((b) => b.sectionType === "SPEED_LIMIT" && Number.isFinite(b.maxSpeedLimitInKmh)).map((b) => ({ bas: b.startPointIndex ?? 0, son: b.endPointIndex ?? -1, kmh: b.maxSpeedLimitInKmh }));
    const s = r.summary ?? {};
    return { ad: i === 0 ? "Önerilen" : `Alternatif ${i}`, nokta, mesafeM: sayi(s.lengthInMeters), sureS: sayi(s.travelTimeInSeconds), gecikmeS: sayi(s.trafficDelayInSeconds), manevralar, sinirlar, ucretli: bolumler.some((b) => /^TOLL/.test(b.sectionType)), feribot: bolumler.some((b) => b.sectionType === "FERRY") };
  }).filter((r) => r.nokta.length >= 2 && r.manevralar.length >= 2);
  if (!liste.length) throw new Error("Bu iki nokta arasında rota bulunamadı.");
  return liste;
}

/** Arama yanıtı → {ad, ayrinti, lat, lon}. Sonuç diske yazılmaz (yalnız oturum belleği). */
export function sonuclariCoz(j) {
  return (j?.results ?? []).filter((r) => r.position).map((r) => ({
    ad: r.poi?.name || r.address?.freeformAddress || "Adsız yer", ayrinti: r.address?.freeformAddress || "", lat: r.position.lat, lon: r.position.lon,
  }));
}
