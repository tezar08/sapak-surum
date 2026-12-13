// app/ses/Anons.kt anonsMetni aynası (metin kuralı tek: değişirse ikisi birlikte; test/birim.test.mjs aynı örnekleri sınar).
// Aşama ve "ne zaman" kararı ortak core SurusIzleyici'de; burada yalnız metin.
const yonu = (t) => (t === "sag" ? "sağa dön" : t === "sol" ? "sola dön" : t === "varis" ? "hedefe vardınız" : "düz devam edin");
const tamsayi = (x) => (Number.isFinite(x) ? Math.trunc(x) : 0); // Kotlin Double.toInt(): sıfıra doğru, NaN → 0

export function anonsMetni(asama, kalanM, tur, sokak, ardindanTur = null, ardindanTur2 = null) {
  const k = tamsayi(kalanM);
  const yon = yonu(tur);
  const ek = !sokak || sokak.trim() === "" ? "" : `, ${sokak}`;
  const m = k >= 200 ? Math.trunc((k + 25) / 50) * 50 : Math.trunc((k + 5) / 10) * 10;
  const ard = asama === "SIMDI" && ardindanTur != null ? `, ardından ${yonu(ardindanTur)}` : "";
  const ard2 = ard !== "" && ardindanTur2 != null ? `, ardından ${yonu(ardindanTur2)}` : "";
  return asama === "SIMDI" ? `Şimdi ${yon}${ek}${ard}${ard2}` : `${m} metre sonra ${yon}${ek}`;
}

/** speechSynthesis tr-TR. iOS: ilk konuşma kullanıcı dokunuşunda açılmalı (kilitAc). Ses yoksa sessiz, hata atmaz. */
export class Ses {
  constructor() { this.ss = typeof speechSynthesis !== "undefined" ? speechSynthesis : null; this.acik = true; this.son = []; }
  sesSec() { const v = this.ss?.getVoices?.() || []; return v.find((x) => x.lang?.toLowerCase().startsWith("tr")) || null; }
  kilitAc() { if (!this.ss) return; const u = new SpeechSynthesisUtterance(" "); u.volume = 0; u.lang = "tr-TR"; this.ss.speak(u); }
  soyle(metin) {
    this.son.push(metin);
    if (!this.ss || !this.acik) return;
    this.ss.cancel(); // QUEUE_FLUSH karşılığı
    const u = new SpeechSynthesisUtterance(metin); u.lang = "tr-TR"; const v = this.sesSec(); if (v) u.voice = v;
    this.ss.speak(u);
  }
}
