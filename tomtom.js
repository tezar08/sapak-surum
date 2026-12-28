// TomTom yanıt ayrıştırıcısı: app/rota/TomTomSaglayici.kt (RotaCozucu.tomtom) ile AYNI alan eşlemesi (Android'in JS aynası).
// Ortak core'a taşınmadı: ayrıştırma JSON/ağ katmanıdır, sürüş kararı değil; core'a dokunmak Android işini bölerdi.
import { sureTahmini } from "./sure.js";
const sayi = (v) => (Number.isFinite(v) ? Math.trunc(v) : 0);
const turu = (m) => (m.startsWith("ARRIVE") ? "varis" : m.includes("RIGHT") ? "sag" : m.includes("LEFT") ? "sol" : "duz"); // ARRIVE_LEFT/RIGHT varış
/** Kart oku: kodun ince ayrımı (tur motor kimliği için değişmez). uturn | kavsak | keskinSag/Sol | hafifSag/Sol | sag | sol | varis | duz */
export const okAnahtar = (kod, tur) => {
  const m = String(kod ?? "");
  if (/UTURN|ROUNDABOUT_BACK/.test(m)) return "uturn";
  if (m.startsWith("ROUNDABOUT")) return "kavsak";
  const y = /RIGHT/.test(m) ? "Sag" : /LEFT/.test(m) ? "Sol" : "";
  if (y && !m.startsWith("ARRIVE")) { if (m.startsWith("SHARP")) return "keskin" + y; if (/^(BEAR|KEEP)|EXIT/.test(m)) return "hafif" + y; }
  return tur;
};
const etiketsiz = (s) => String(s ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); // instructionsType=tagged mesajı

/** Bölüm noktası [startPointIndex, endPointIndex] rotanın TÜM noktalarına göre; talimatın pointIndex'i ile aynı eksen. */
const bolumBul = (bolumler, tur, pi) => bolumler.find((b) => b.sectionType === tur && pi >= (b.startPointIndex ?? 0) && pi <= (b.endPointIndex ?? -1));
/** Yol numarası levhadaki gibi ("O-3", "D-100"); yoksa boş. Avrupa (E) numarası levhada ikincil olduğundan atlanır. */
const yolNo = (l) => { for (const x of Array.isArray(l) ? l : []) { const m = /^\s*([OD])\s*-?\s*(\d{1,3})\b/i.exec(typeof x === "string" ? x : x?.text ?? ""); if (m) return `${m[1].toUpperCase()}-${m[2]}`; } return ""; };

/** Feribotla geçilen bölümün ortası ya da null. */
const vapurYeri = (nokta, bolumler) => { const f = bolumler.find((b) => b.sectionType === "FERRY"), a = nokta[f?.startPointIndex], b = nokta[f?.endPointIndex]; return a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : null; };
export function rotalariCoz(j) {
  const dizi = j?.routes;
  if (!Array.isArray(dizi)) throw new Error("Rota yanıtı anlaşılamadı.");
  const liste = dizi.map((r) => {
    const nokta = (r.legs ?? []).flatMap((l) => (l.points ?? []).map((p) => [p.latitude, p.longitude]));
    const bolumler = r.sections ?? [];
    const manevralar = (r.guidance?.instructions ?? []).map((o) => {
      const m = String(o.maneuver ?? ""), pi = o.pointIndex ?? -1;
      const serit = bolumBul(bolumler, "LANES", pi)?.lanes?.map((x) => ({ yonler: x.directions ?? [], izlenen: x.follow || null }));
      return {
        tur: turu(m), ok: okAnahtar(m, turu(m)), sokak: o.street || "", mesaj: etiketsiz(o.message), mesafeM: sayi(o.routeOffsetInMeters), sureS: Number.isFinite(o.travelTimeInSeconds) ? o.travelTimeInSeconds : null, kod: m,
        levha: o.signpostText ?? "", cikisNo: o.exitNumber ?? "", kavsak: sayi(o.roundaboutExitNumber), yolNo: yolNo(o.roadNumbers),
        seritler: serit ?? [], otoyol: !!bolumBul(bolumler, "MOTORWAY", pi),
      };
    });
    const sinirlar = bolumler.filter((b) => b.sectionType === "SPEED_LIMIT" && Number.isFinite(b.maxSpeedLimitInKmh)).map((b) => ({ bas: b.startPointIndex ?? 0, son: b.endPointIndex ?? -1, kmh: b.maxSpeedLimitInKmh }));
    const trafik = bolumler.filter((b) => b.sectionType === "TRAFFIC").map((b) => ({ bas: b.startPointIndex ?? 0, son: b.endPointIndex ?? -1, sn: sayi(b.delayInSeconds), duzey: sayi(b.magnitudeOfDelay), tur: b.simpleCategory ?? "OTHER" })).filter((b) => b.son > b.bas);
    const s = r.summary ?? {}, t = sureTahmini(s), oran = t.sureS / (sayi(s.travelTimeInSeconds) || 1);
    if (oran !== 1) for (const m of manevralar) if (m.sureS != null) m.sureS = Math.round(m.sureS * oran); // kalan süre eğrisi toplamla aynı ölçekte
    return { nokta, mesafeM: sayi(s.lengthInMeters), ...t, manevralar, sinirlar, trafik, ucretli: bolumler.some((b) => /^TOLL/.test(b.sectionType)), feribot: bolumler.some((b) => b.sectionType === "FERRY"), vapur: vapurYeri(nokta, bolumler) };
  }).filter((r) => r.nokta.length >= 2 && r.manevralar.length >= 2);
  if (!liste.length) throw new Error("Bu iki nokta arasında rota bulunamadı.");
  const en = liste.reduce((a, r) => (r.sureS < a.sureS ? r : a)); if (liste[0].sureS - en.sureS >= 180) liste.unshift(...liste.splice(liste.indexOf(en), 1)); // düzeltilmiş süreyle belirgin hızlı olan öne
  return liste.map((r, i) => ({ ad: i === 0 ? "Önerilen" : `Alternatif ${i}`, ...r }));
}

/** Arama yanıtı → {ad, ayrinti, lat, lon}. Sonuç diske yazılmaz (yalnız oturum belleği). */
export function sonuclariCoz(j) {
  return (j?.results ?? []).filter((r) => r.position).map((r) => ({
    ad: r.poi?.name || r.address?.freeformAddress || "Adsız yer", ayrinti: r.address?.freeformAddress || "", lat: r.position.lat, lon: r.position.lon,
  }));
}
