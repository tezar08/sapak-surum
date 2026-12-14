// Anons metnini SESLENDİRMEYE hazırlar (core motorunun metni rakamlı: "300 metre", "1,5 kilometre", "14.40"): rakam → kelime, kısaltma açma, kısa cümle/virgül.
// Ayrıca cihaz sesi (speechSynthesis) sıralaması. Saf işlev: DOM/ses yok, birim testli.
const BIR = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const ON = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];

/** 0..999999 → Türkçe okunuş ("bir" önde yalnız tek başına: "yüz", "bin" ama "bir milyon" bu aralıkta yok). */
export function sayiOku(n) {
  n = Math.trunc(Number(n));
  if (!Number.isFinite(n) || n < 0 || n > 999999) return String(n);
  if (n === 0) return BIR[0];
  const uc = (k) => { // 1..999 → kelime dizisi
    const y = Math.trunc(k / 100), o = Math.trunc(k / 10) % 10, b = k % 10, p = [];
    if (y) { if (y > 1) p.push(BIR[y]); p.push("yüz"); }
    if (o) p.push(ON[o]);
    if (b) p.push(BIR[b]);
    return p;
  };
  const bin = Math.trunc(n / 1000), kalan = n % 1000, p = [];
  if (bin) { if (bin > 1) p.push(...uc(bin)); p.push("bin"); }
  p.push(...uc(kalan));
  return p.join(" ");
}

const KISALTMA = [[/\bCd\.|\bCad\./g, "Caddesi"], [/\bSk\.|\bSok\./g, "Sokağı"], [/\bBlv\.|\bBulv\./g, "Bulvarı"], [/\bMah\.|\bMh\./g, "Mahallesi"]];

/** Konuşma metni: kısaltma aç, saat/ondalık/tamsayı kelimeye çevir, "N metre sonra" sonrasına virgül. */
export function konusMetni(metin) {
  let t = String(metin ?? "");
  for (const [re, s] of KISALTMA) t = t.replace(re, s);
  // Saat "14.40" / "9.05": noktalı iki hane dakika (mesafe ondalığı virgüllüdür, karışmaz).
  t = t.replace(/\b([01]?\d|2[0-3])\.([0-5]\d)\b/g, (_, s, d) => sayiOku(+s) + (d === "00" ? "" : " " + (d[0] === "0" ? "sıfır " + BIR[+d[1]] : sayiOku(+d))));
  // "1,5 kilometre" → "bir buçuk kilometre"; "0,5" → "yarım"
  t = t.replace(/\b(\d+),5\b/g, (_, k) => (k === "0" ? "yarım" : sayiOku(+k) + " buçuk"));
  t = t.replace(/\b\d+\b/g, (s) => sayiOku(+s));
  t = t.replace(/\b(metre|kilometre) sonra(?!,)(?=\s)/g, "$1 sonra,");
  return t.replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").trim();
}

/** tr sesleri, en iyi önce: Enhanced/Premium/Gelişmiş/Siri adlı > localService > diğer; eşitte ad sırası (kararlı). */
export function sesleriSirala(sesler) {
  const puan = (v) => (/enhanced|premium|gelişmiş|siri/i.test(`${v.name} ${v.voiceURI}`) ? 2 : 0) + (v.localService ? 1 : 0);
  return [...(sesler || [])].filter((v) => v.lang?.toLowerCase().replace("_", "-").startsWith("tr")).sort((a, b) => puan(b) - puan(a) || String(a.name).localeCompare(String(b.name)));
}

/** Seçili ses adı (voiceURI) listede varsa o, yoksa en iyisi; hiç tr yoksa null. */
export function sesSec(sesler, secili) { const l = sesleriSirala(sesler); return l.find((v) => v.voiceURI === secili) || l[0] || null; }
