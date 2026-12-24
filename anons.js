// Anons METNİ ve kuyruk kuralı JS'te YOK: ortak Kotlin core motoru (core AnonsMotoru.kt, PwaKopru.kt PwaAnons; Android Anons.kt ile aynı).
// Burada yalnız speechSynthesis (tr-TR) ve core kuyruk kararının uygulanması.
import { konusMetni, sesSec } from "./sesmetin.js";
const coreAl = () => globalThis.core?.harita?.core ?? null;

/** Ortak motordan yeni anons kapısı; core yüklenmediyse null. ayrinti: "YALNIZ_UYARI" | "NORMAL" | "AYRINTILI". */
export function motorYap(ayrinti = "NORMAL") { const c = coreAl(); return c ? new c.PwaAnons(ayrinti) : null; }

/** Süzgeçsiz metin (eski imza; motor yoksa ""). */
export function anonsMetni(asama, kalanM, tur, sokak, ardindanTur = null, ardindanTur2 = null) {
  const m = motorYap();
  return m ? (m.metin(asama, Number(kalanM), tur, sokak ?? "", ardindanTur, ardindanTur2) ?? "") : "";
}

/** Ayarlar'daki "Dinle" örnek cümlesi (nöral ve cihaz sesi aynı metni okur). */
export const ORNEK_CUMLE = "Üç yüz metre sonra, sağa dönün.";

/** Nöral (zerre-tts, Web Worker) ya da speechSynthesis tr-TR + core öncelikli kuyruk. iOS: ilk konuşma kullanıcı dokunuşunda açılmalı (kilitAc). Ses yoksa sessiz, hata atmaz. */
export class Ses {
  constructor(ayrinti = "NORMAL") { this.ss = typeof speechSynthesis !== "undefined" ? speechSynthesis : null; this.acik = true; this.son = []; this.ayrinti = ayrinti; this.hiz = 1; this.m = null; this.bekci = null; this.no = 0;
    this.tur = "noral"; this.sesAd = ""; this.noral = null; this.yavas = false; this.onDurum = null; } // noral: Noral örneği (hazır olunca); yavas: RTF > 0,8 → cihaz sesi
  motor() { if (!this.m) this.m = motorYap(this.ayrinti); return this.m; }
  sesSec() { return sesSec(this.ss?.getVoices?.() || [], this.sesAd); }
  noralKullan() { return this.tur === "noral" && !!this.noral?.hazir && !this.yavas; }
  /** Sonraki anonsları önceden üret (rota biliniyor): bellekte, diske yazılmaz. */
  onYukle(metinler) { if (this.noralKullan()) for (const t of metinler) if (t) this.noral.uret(konusMetni(t), 0, this.hiz).catch(() => {}); }
  dene() { this.konus(ORNEK_CUMLE, true); }
  sustur() { this.no++; clearTimeout(this.bekci); this.noral?.durdur(); this.ss?.cancel(); }
  kilitAc() { this.noral?.kilitAc(); if (!this.ss) return; const u = new SpeechSynthesisUtterance(" "); u.volume = 0; u.lang = "tr-TR"; this.ss.speak(u); }
  sifirla() { this.motor()?.sifirla(); this.sustur(); }
  /** Yeni rota / yeni sürüş: tekrar süzgeci sıfırlanır (manevra sıra numaraları 0'dan başlar); o an okunan cümle KESİLMEZ. */
  yeniRota() { this.motor()?.sifirla(); }

  manevra(asama, kalanM, idx, man, m2, m3, tMs) {
    const m = this.motor(); if (!m) return null;
    return this.uygula(m.manevra(asama, Number(kalanM), idx, man.tur, man.sokak ?? "", man.kod ?? "", man.levha ?? "", man.cikisNo ?? "", man.kavsak ?? 0,
      m2?.tur ?? null, m2?.kod ?? null, m3?.tur ?? null, m3?.kod ?? null, tMs));
  }
  varis(tMs) { return this.uygula(this.motor()?.varis(tMs) ?? "AT"); }
  ozet(sureS, saat, dk, gecikmeS, tMs) { return this.uygula(this.motor()?.ozet(sureS, saat, dk, gecikmeS, tMs) ?? "AT"); }
  yenidenRota(tMs) { return this.uygula(this.motor()?.yenidenRota(tMs) ?? "AT"); }
  ayrintiDegistir(a) { this.ayrinti = a; this.motor()?.ayrintiDegistir(a); }
  gpsKayip(tMs) { return this.uygula(this.motor()?.gpsKayip(tMs) ?? "AT"); }

  /** Core kuyruk kararı: KES → cancel + konuş; SOYLE → konuş; SIRAYA → core bekletir; AT → yok. Dönüş: kabul edilen metin ya da null. */
  uygula(karar) {
    if (karar === "AT") return null;
    const t = this.motor().sonMetin(); this.son.push(t);
    if (karar === "KES" || karar === "SOYLE") this.konus(t, karar === "KES");
    return t;
  }
  konus(metin, kes) {
    const no = ++this.no; // kesilen sözün geç gelen onend/onerror'u kuyruğu ilerletmesin
    clearTimeout(this.bekci);
    // onend gelmezse (arka plan/headless) kuyruk kilitlenmesin: metin uzunluğuna göre bekçi.
    this.bekci = setTimeout(() => this.bitti(no), 3000 + metin.length * 120 + (this.tur === "noral" ? 5000 : 0));
    if (!this.acik) return;
    const t = konusMetni(metin);
    if (this.noralKullan()) {
      if (kes) this.noral.durdur();
      this.noral.uret(t, 0, this.hiz).then((r) => {
        if (no !== this.no) return;
        if (this.noral.yavasMi() && !this.yavas) { this.yavas = true; this.onDurum?.(); } // ölçülen gerçek zaman faktörü > 0,8: sonraki anonslar cihaz sesiyle
        return this.noral.cal(r.ses, r.sr, this.duzey ?? 1, () => this.bitti(no)).then((ok) => { if (!ok && no === this.no) this.cihazKonus(t, kes, no); });
      }).catch(() => { if (no === this.no) this.cihazKonus(t, kes, no); });
      return;
    }
    this.cihazKonus(t, kes, no);
  }
  cihazKonus(metin, kes, no) {
    if (!this.ss) return;
    if (kes) this.ss.cancel();
    const u = new SpeechSynthesisUtterance(metin); u.lang = "tr-TR"; u.rate = this.hiz; u.volume = this.duzey ?? 1; const v = this.sesSec(); if (v) u.voice = v;
    u.onend = u.onerror = () => this.bitti(no);
    this.ss.speak(u);
  }
  bitti(no) {
    if (no !== this.no) return;
    clearTimeout(this.bekci); this.bekci = null;
    const s = this.motor()?.bitti(performance.now());
    if (s) this.konus(s, false);
  }
}
