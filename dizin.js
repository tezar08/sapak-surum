// Telefondaki yer dizini: ilk harften başlayan tahmin, internet ve kota yok. Veri: yerler.txt (tools/yolveri/yerler.py, OpenStreetMap ODbL).
// Saf mantık (DOM yok, birim testli). Sorgu hiçbir yere gönderilmez ve saklanmaz.
import { mesafe } from "./geo.js";
import { AILE, KATEGORILER, sade } from "./ara.js";
export { sade };

const KISA = { cd: "cadde", cad: "cadde", sk: "sokak", sok: "sokak", blv: "bulvar", bulv: "bulvar", mah: "mahalle", mh: "mahalle", hst: "hastane" };
/** "sokağı/sokak", "caddesi/cad." aynı sayılsın: ek almış yer türü yalın köke iner. */
const KOK = [["sokag", "sokak"], ["sokak", "sokak"], ["cadde", "cadde"], ["bulvar", "bulvar"], ["mahalle", "mahalle"]];
const kok = (k) => KOK.find(([a]) => k.startsWith(a))?.[1] ?? k;
export const parcala = (q) => sade(q).split(" ").filter(Boolean).map((k) => kok(KISA[k] ?? k));

const KAT_SOZ = { akaryakit: ["akaryakit", "benzin", "benzinlik", "petrol", "mazot", "lpg"], otopark: ["otopark", "park yeri", "ispark"], sarj: ["sarj", "elektrikli arac sarj"], yemek: ["yemek", "restoran", "lokanta", "restaurant"], kafe: ["kafe", "kahve", "cafe"], market: ["market", "bakkal", "supermarket"], eczane: ["eczane", "nobetci eczane"], atm: ["atm", "bankamatik", "para cek"] };
/** "benz" → akaryakit: en az üç harf yazılınca yakındaki tür önerilir ("en yakın" sözü atlanır). */
export function turTahmin(q) {
  const s = sade(q).trim().replace(/ +/g, " ").replace(/^(en )?yakin(daki|imdaki)? ?/, ""); if (s.length < 3) return null;
  return KATEGORILER.find((k) => KAT_SOZ[k.id]?.some((x) => x.startsWith(s))) ?? null;
}

/** İki söz arasındaki yazım hatası sayısı; b'nin yalnız başı karşılaştırılır (yarım yazılmış söz). Yer değiştiren komşu iki harf tek hata. sinir aşılırsa sinir+1. */
export function hataSayisi(a, b, sinir) {
  let o2 = null, o = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const s = [i]; let en = i;
    for (let j = 1; j <= b.length; j++) { s[j] = Math.min(o[j] + 1, s[j - 1] + 1, o[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (o2 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) s[j] = Math.min(s[j], o2[j - 2] + 1); if (s[j] < en) en = s[j]; }
    if (en > sinir) return sinir + 1; o2 = o; o = s;
  }
  return Math.min(...o.slice(Math.max(0, a.length - sinir)));
}

/** Tek sıralama ölçüsü (dizin, kendi yerlerin ve internetten gelenler): ad ne kadar uyuyor, yer ne kadar bilinen, ne kadar yakın. Uymuyorsa null. ad: " " ile başlayan sade ad. */
export function puanla(ad, cevre, soz, tam, onem, m) {
  let p = 0, adda = 0;
  for (const k of soz) { const i = ad.indexOf(" " + k); if (i < 0) { if (cevre.indexOf(" " + k) < 0) return null; p += 6; continue; } adda++; const son = ad[i + 1 + k.length]; p += 10 + (son === undefined || son === " " ? 8 : 0) + (i === 0 ? 14 : 0); }
  if (!adda) return null;
  if (ad.startsWith(" " + tam)) p += ad.length === tam.length + 1 ? 70 : 34;
  return p - Math.min(18, (ad.length - tam.length) * 0.5) + onem * 0.6 - (m == null ? 0 : 9 * Math.log2(1 + m / 1000));
}

export const temizAd = (s) => " " + sade(s).trim().replace(/ +/g, " ").split(" ").map(kok).join(" ");
/** temizAd'ın bütün metne uygulanan hâli (sekme ve satır sonu durur); ikisinin aynı sonucu verdiği testlidir. */
const TOPLU = [[/[ıİIîÎ]/g, "i"], [/[şŞ]/g, "s"], [/[ğĞ]/g, "g"], [/[üÜûÛ]/g, "u"], [/[öÖ]/g, "o"], [/[çÇ]/g, "c"], [/[âÂ]/g, "a"], [/[A-Z]+/g, (x) => x.toLowerCase()], [/[^a-z0-9\n\t\p{L}]+/gu, " "], [/\b(?:(sokak)|(sokag)|(cadde|bulvar|mahalle))[a-z0-9]*/g, (_, x, y, z) => (y ? "sokak" : x ?? z)]];
export class Dizin {
  constructor() { this.n = 0; this.ad = []; this.s = []; this.k = []; this.i = []; this.h = []; this.la = []; this.lo = []; this.o = []; this.sozluk = null; }
  /** Metni parça parça işler; ara() her parçadan sonra beklenir ki ekran takılmasın. Sadeleştirme bütün metinde bir kez yapılır (satır satır 10 kat yavaş). */
  async yukle(metin, ara = () => null, boy = 1500) {
    const bas = metin.indexOf("\n"), b = JSON.parse(metin.slice(0, bas)), g = metin.slice(bas + 1); await ara();
    this.kat = b.kat; this.ilce = b.ilce; this.mah = b.mah; this.ilceS = b.ilce.map(temizAd); this.mahS = b.mah.map(temizAd);
    let s = g; for (const [re, h] of TOPLU) { s = s.replace(re, h); await ara(); }
    const S = g.split("\n"), T = s.split("\n"); await ara();
    for (let j = 0; j < S.length; j++) {
      if (j % boy === boy - 1) await ara(); if (!S[j]) continue; const [ad, k, i, h, la, lo, o] = S[j].split("\t"), c = ad.indexOf("|");
      this.ad.push(c < 0 ? ad : ad.slice(0, c)); this.s.push(" " + T[j].slice(0, T[j].indexOf("\t")).trim()); this.k.push(parseInt(k, 36)); this.i.push(i ? parseInt(i, 36) : -1); this.h.push(h ? parseInt(h, 36) : -1); this.la.push(40 + parseInt(la, 36) / 1e4); this.lo.push(27 + parseInt(lo, 36) / 1e4); this.o.push(parseInt(o, 36));
    }
    this.n = this.ad.length; return this;
  }
  cevre(j) { return (this.i[j] >= 0 ? this.ilceS[this.i[j]] : "") + (this.h[j] >= 0 ? this.mahS[this.h[j]] : ""); }
  satir(j, konum) {
    const kat = this.kat[this.k[j]], m = konum ? mesafe(konum, [this.la[j], this.lo[j]]) : null, mah = this.h[j] >= 0 ? this.mah[this.h[j]] : "";
    return { ad: this.ad[j], adres: [this.ilce[this.i[j]] ?? "", mah === "Merkez" ? "" : mah].filter((x) => x && x !== this.ad[j]).join(" · ") || "İstanbul", lat: this.la[j], lon: this.lo[j], kat, aile: AILE[kat] ?? "yer", m, onem: this.o[j] };
  }
  /** Haritada basılan noktaya en yakın kayıtlı yer (en çok 150 m); yoksa null. */
  yakin(la, lo, sinir = 150) {
    let en = sinir, k = -1; const kx = Math.cos((la * Math.PI) / 180) * 111320;
    for (let j = 0; j < this.n; j++) { const y = Math.abs(this.la[j] - la) * 111320; if (y > en) continue; const m = Math.hypot(y, (this.lo[j] - lo) * kx); if (m < en) { en = m; k = j; } }
    return k < 0 ? null : this.satir(k, null);
  }
  tara(soz, konum, n) {
    const l = [], tam = soz.join(" "), kx = Math.cos((41 * Math.PI) / 180) * 111.32, bas = soz.map((k) => " " + k);
    for (let j = 0; j < this.n; j++) {
      const s = this.s[j]; let yok = 0; for (const b of bas) if (s.indexOf(b) < 0) yok++; if (yok === bas.length) continue;
      const cevre = this.cevre(j); if (yok && !bas.every((b) => s.indexOf(b) >= 0 || cevre.indexOf(b) >= 0)) continue;
      const km = konum ? Math.hypot((this.la[j] - konum[0]) * 111.32, (this.lo[j] - konum[1]) * kx) : 0;
      const p = puanla(s, cevre, soz, tam, this.o[j], konum ? km * 1000 : null);
      if (p != null) l.push([p, j]);
    }
    return l.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n);
  }
  /** Dizinde hiç geçmeyen sözü en yakın bilinen söze çevirir: "kadkioy" → "kadikoy". */
  duzelt(soz) {
    this.sozluk ??= [...this.s.concat(this.ilceS, this.mahS).reduce((m, s) => { for (const k of s.split(" ")) if (k.length > 3) m.set(k, (m.get(k) ?? 0) + 1); return m; }, new Map())];
    let degisti = false;
    const y = soz.map((k) => {
      if (k.length < 4 || /\d/.test(k) || this.sozluk.some(([w]) => w.startsWith(k))) return k;
      const sinir = k.length > 7 ? 2 : 1; let en = null;
      for (const [w, f] of this.sozluk) { if (w[0] !== k[0] && w[1] !== k[1]) continue; const h = hataSayisi(k, w, sinir); if (h <= sinir && (!en || h < en.h || (h === en.h && f > en.f))) en = { w, h, f }; }
      if (en) degisti = true; return en?.w ?? k;
    });
    return degisti ? y : null;
  }
  /** Yazılana uyan en iyi n yer { ad, adres, lat, lon, kat, aile, m }; aynı adla yan yana duran tek kez. konum: [enlem, boylam] ya da null. */
  ara(q, konum = null, n = 8) {
    let soz = parcala(q); if (!soz.length || !this.n) return [];
    let l = this.tara(soz, konum, n * 12);
    if (!l.length) { const bitisik = " " + soz.join(""), y = this.duzelt(soz); if (y) l = this.tara(y, konum, n * 4); else if (soz.join("").length > 5) for (let j = 0; j < this.n && l.length < n; j++) if ((" " + this.s[j].replaceAll(" ", "")).startsWith(bitisik)) l.push([0, j]); }
    const son = [];
    for (const [p, j] of l) { const x = this.satir(j, konum); const ayni = son.filter((y) => y.ad === x.ad); if (ayni.length > 2 || ayni.some((y) => mesafe([y.lat, y.lon], [x.lat, x.lon]) < 400)) continue; /* zincir mağaza listeyi doldurmasın */ x.p = p; son.push(x); if (son.length === n) break; }
    return son;
  }
}

/** Kullanıcının kendi yerleri (ev, iş, favori, son gidilen): adı ya da adresi uyan, tekrarsız, önce uyumu iyi olan. */
export function benimAra(q, liste, konum = null, n = 3) {
  const soz = parcala(q); if (!soz.length) return [];
  const l = liste.map((y) => { const m = konum ? mesafe(konum, [y.lat, y.lon]) : null, [bas, ...ek] = y.ad.split(","), p = puanla(temizAd(bas), temizAd(`${ek.join(" ")} ${y.adr ?? ""}`), soz, soz.join(" "), y.onem ?? 60, m); return p == null ? null : { ...y, m, p }; }).filter(Boolean).sort((a, b) => b.p - a.p), son = [];
  for (const x of l) { if (!son.some((y) => mesafe([y.lat, y.lon], [x.lat, x.lon]) < 60)) son.push(x); if (son.length === n) break; } return son;
}
const UZAK_ONEM = { havalimani: 95, bolge: 84, avm: 76, hastane: 66, tren: 74, iskele: 70 };
/** İnternetten gelen satırlar: aynı ölçüyle sıralanır, zaten görünen yer yinelenmez. */
export function uzakSirala(q, uzak, var_ = []) {
  const soz = parcala(q), tam = soz.join(" ");
  return uzak.filter((x) => !var_.some((y) => { const m = mesafe([y.lat, y.lon], [x.lat, x.lon]); return m < 30 || (m < 400 && sade(y.ad) === sade(x.ad)); }))
    .map((x, i) => ({ ...x, p: puanla(temizAd(x.ad), temizAd(x.adres ?? ""), soz, tam, x.onem ?? UZAK_ONEM[x.kat] ?? 40, x.m) ?? -9 * Math.log2(1 + (x.m ?? 0) / 1000), i })).sort((a, b) => b.p - a.p || a.i - b.i);
}
/** Dizin yetti mi: adı tam yazılan, bilinen ya da yakın yer varsa internete sorulmaz (arama kotası dar). Kapı numarası, yarım söz ve dizinin kapsamadığı yer (Silivri, Sabiha Gökçen) sorulur. */
export const yeter = (q, l) => { const s = parcala(q).join(" "); return l.slice(0, 3).some((x) => temizAd(x.ad) === " " + s && (x.onem >= 60 || (x.m ?? Infinity) < 5000)); };
/** Yerel ve internet satırları tek liste, aynı ölçüyle (ikisi de p taşır). */
export const karistir = (yerel, uzak, n = 12) => [...yerel, ...uzak].sort((a, b) => b.p - a.p).slice(0, n);
