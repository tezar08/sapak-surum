// Yerel hata kaydı (Android HataDeposu karşılığı): dönen kayıt, aynı hata tek satır + sayaç. Konum ve anahtar YAZILMAZ.
const ANAHTAR = "sapak.hata", EN_COK = 30;
export function temizle(s) {
  return String(s ?? "")
    .replace(/[?#][^\s)]*/g, "") // URL sorgu/parça (anahtar burada taşınır)
    .replace(/-?\d{1,3}\.\d{3,}/g, "<sayı>") // koordinat benzeri ondalık
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, "<gizli>") // uzun belirteç/anahtar
    .slice(0, 300);
}
export function hataKaydet(mesaj, kaynak, satir) {
  try {
    const liste = JSON.parse(localStorage.getItem(ANAHTAR) || "[]");
    const m = temizle(mesaj), k = temizle(kaynak).split("/").pop();
    const var_ = liste.find((x) => x.m === m && x.k === k && x.s === satir);
    if (var_) { var_.n++; var_.t = Date.now(); } else liste.push({ m, k, s: satir ?? 0, n: 1, t: Date.now() });
    while (liste.length > EN_COK) liste.shift();
    localStorage.setItem(ANAHTAR, JSON.stringify(liste));
  } catch { /* kayıt yeri yoksa (gizli sekme) hata kaydı sessizce yok: tekrar hata atmak döngü yapar */ }
}
export const hatalar = () => { try { return JSON.parse(localStorage.getItem(ANAHTAR) || "[]"); } catch { return []; } };
export function hataDinle() {
  addEventListener("error", (e) => hataKaydet(e.message || e.error?.message, e.filename, e.lineno));
  addEventListener("unhandledrejection", (e) => hataKaydet(e.reason?.message || e.reason, "promise", 0));
}
