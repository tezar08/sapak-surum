// Profil / Yerler / Ayarlar ekranları (taslak P/index.html bileşenleri). Veri tek yerel kaynaktan (depo.js); veri yoksa boş durum,
// altyapısı olmayan seçenek devre dışı + kısa neden. Olaylar app.js'te data-* ile temsil edilir (burada yalnız HTML).
import { kisalt } from "./levha.js";
import { goreceTarih } from "./depo.js";
import { AILE, kmYaz } from "./ara.js";
import { mesafe } from "./geo.js";
import { ARACLAR, RENKLER } from "./arac.js";

const G = {
  harita: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
  kalem: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/><path d="M13.500 7l3.500 3.500"/>',
  yerler: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  profil: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
  ayarlar: '<path d="M3 6h18M3 12h18M3 18h18"/><circle class="d" cx="15" cy="6" r="2.6"/><circle class="d" cx="8" cy="12" r="2.6"/><circle class="d" cx="14" cy="18" r="2.6"/>',
  ev: '<path d="M4 11 12 4l8 7v9H4Z"/><path d="M10 20v-5h4v5"/>', is: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  park: '<path d="M8 20V4h5a4.5 4.5 0 0 1 0 9H8"/>', son: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', arti: '<path d="M12 5v14M5 12h14"/>', eksi: '<path d="M5 12h14"/>',
  ok: '<path d="M9 6l6 6-6 6"/>', geri: '<path d="M15 6l-6 6 6 6"/>', daha: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  cop: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', yenile: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
  kopya: '<path d="M9 9h11v11H9z"/><path d="M15 5.5V4H4v11h1.5"/>',
  al: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 14v6h16v-6"/>', yukle: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 14v6h16v-6"/>', liste: '<path d="M9 6h11M9 12h11M9 18h11M3.2 6h2.6M3.2 12h2.6M3.2 18h2.6"/>',
  ses: '<path d="M4 9h4l5-4v14l-5-4H4Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
  rota: '<circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="5.5" r="2.5"/><path d="M7.5 16.5c3-1 3-4.5 6-6s2.5-2 3-3"/>',
  arac: '<path d="M3.5 14 5.4 8.4A2.2 2.2 0 0 1 7.5 7h9a2.2 2.2 0 0 1 2.1 1.4l1.9 5.6v4.5a1 1 0 0 1-1 1H18a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1z"/><path d="M3.5 14h17"/>',
  kilit: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', bilgi: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 6.6v2.6"/>',
  telefon: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', git: '<path d="M20 4 3.5 11l7.2 2.3L13 20.5z"/>',
  ara: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/>',
  ag: '<path d="M3.500 9.500a12.500 12.500 0 0 1 17 0M6.800 13.200a8 8 0 0 1 10.400 0M10 16.800a3.500 3.500 0 0 1 4 0"/><path d="M12 20v.1"/>',
  uyari: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 14.9v2.5"/>',
  hava: '<path d="M7.5 14.5a4 4 0 0 1-.4-7.98A5.5 5.5 0 0 1 17.6 8.3a3.1 3.1 0 0 1-.6 6.2Z"/><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/>',
};
/** 24'lük kalın çizgili simge (.ic): düğme yazısının yanında. */
export const ikon = (p, n = 22) => `<svg class="ic" width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
export const YENILIK_SIMGELERI = Object.keys(G);
export const sekmeSimge = (k) => G[k];
export const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const g = (n, c = "") => `<svg class="gl ${c}" viewBox="0 0 24 24" aria-hidden="true">${G[n].replace(/class="d"/g, 'fill="var(--kart)"')}</svg>`;
/** Dar levhada kapı numarası kaybolmasın: "Çırağan Caddesi 12, Beşiktaş" → "Çırağan Cd. 12". */
export const adresKisa = (ad) => kisalt(ad.split(",")[0]);
const karo = (n) => `<span class="karo">${g(n)}</span>`;
/** Kullanıcının kendi yeri: KARE karo, aile renginde (daire = dünyadaki yer). */
export const yerKaro = (y) => { const s = y.simge ?? "yildiz"; return `<span class="kat yerim" data-aile="${AILE[s]}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#k-${s}"/></svg></span>`; };
const sayi = (n) => (n == null ? "–" : new Intl.NumberFormat("tr-TR").format(n));
const ok = g("ok");
const salter = (k, acik, dd, ad) => `<button class="salter" role="switch" data-k="${k}" aria-checked="${!!acik}" aria-label="${e(ad)}" ${dd ? "disabled" : ""}><span class="topuz"></span></button>`;
/** sec: ["Açık", ["Yalnız uyarı","Uyarı"], ...]; sel: seçili dizin; dd: devre dışı. */
const seg = (k, sec, sel, ad, dd) => `<div class="seg" role="radiogroup" aria-label="${e(ad)}" ${dd ? 'aria-disabled="true"' : ""}>${sec.map((s, i) => { const [u, ks] = Array.isArray(s) ? s : [s, s];
  return `<button role="radio" data-k="${k}" data-i="${i}" aria-checked="${i === sel}" ${dd ? "disabled" : ""}><span class="uzun">${u}</span><span class="kisa">${ks}</span></button>`; }).join("")}</div>`;
/** Kaydırıcı: değer min..max aralığında, adım; yüzde ile gösterilir. */
const kay = (k, ad, v, min, max, dd) => { const p = Math.round(((v - min) / (max - min)) * 100);
  return `<div class="kay" role="slider" tabindex="0" data-k="${k}" data-min="${min}" data-max="${max}" aria-label="${e(ad)}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${v}" ${dd ? 'aria-disabled="true"' : ""}><span class="kiz"><span class="kdolu" style="width:${p}%"></span></span><span class="ktopuz" style="left:${p}%"></span></div>`; };
const satir = (o) => { const sol = o.g ? karo(o.g) : ""; const met = `<span class="metin"><span class="bas">${o.bas}</span>${o.alt ? `<span class="alt">${o.alt}</span>` : ""}</span>`;
  const son = o.son ? `<span class="son">${o.son}</span>` : ""; const c = `satir ${o.g ? "yanli" : ""}`; const d = o.da ? ` ${o.da}` : "";
  return o.buton ? `<button class="${c}"${d}>${sol}${met}${son}</button>` : `<div class="${c}"${d} ${o.dd ? 'aria-disabled="true"' : ""}>${sol}${met}${son}</div>`; };
const blok = (bas, ic, deger) => `<div class="blok"><div class="metin"><span class="bas">${bas}</span>${deger ? `<span class="alt sayi">${deger}</span>` : ""}</div>${ic}</div>`;
const kart = (ic) => `<div class="kart">${ic}</div>`;
const grup = (b, ic) => `<section><h2 class="grup">${b}</h2>${kart(ic)}</section>`;
// Üst düzey sayfada geri haritaya döner (sekme çubuğu yok: Yerler/Profil/Ayarlar alt sayfadan açılır).
const ust = (b, geri) => `<div class="ust"><button class="sd" ${geri ? 'data-geri aria-label="Geri"' : 'data-sekme="harita" aria-label="Haritaya dön"'}>${g("geri")}</button><h1>${b}</h1></div>`;
const not = (m) => `<p class="not">${g("telefon")}${m}</p>`;

// ---- Yerler ----
/** Üstte karayolu mesafe levhası: Ev, İş ve favoriler, sağda uzaklık. duzen: uzaklık yerine kalem. konum yoksa uzaklık yazılmaz. */
export function yerlerHtml({ ev, is, son, kayit = [], park = null }, simdi = new Date(), menu = -1, { konum = null, duzen = false, hepsi = false } = {}) {
  const cok = kayit.length > 6 && !hepsi && !duzen, uzak = (y) => (konum ? kmYaz(mesafe(konum, [y.lat, y.lon])) : "");
  const lsat = (nit, dNit, ad, alt, y) => `<div class="ml-sat"${nit.startsWith('data-yer="kayit:') && !duzen ? nit.replace("data-yer", " data-kay") : ""}><button class="ml-yer" ${y && duzen ? `${dNit} aria-label="${e(ad)} düzenle"` : nit}><span class="metin"><b>${e(ad)}</b>${alt ? `<span class="tek">${e(alt)}</span>` : ""}</span>${y && !duzen ? `<span class="ml-km">${uzak(y)}</span>` : ""}${y && !duzen ? "" : g(y ? "kalem" : "arti")}</button></div>`;
  const levha = `<div class="levha ml">${[["ev", "Ev", ev], ["is", "İş", is]].map(([k, ad, y]) => lsat(`data-yer="${k}"`, `data-yer-ac="${k}"`, ad, y ? adresKisa(y.ad) : "Adres ekle", y)).join("")}${(cok ? kayit.slice(0, 5) : kayit).map((y, i) => lsat(`data-yer="kayit:${i}"`, `data-fav-duz="${i}"`, y.ad, y.adr && adresKisa(y.adr) !== y.ad ? adresKisa(y.adr) : "", y)).join("")}${cok ? `<div class="ml-sat"><button class="ml-yer ml-hepsi" data-hepsi>Tümünü göster (${kayit.length + 2})</button></div>` : ""}</div>${konum && (ev || is || kayit.length) && !duzen ? '<p class="ml-not">Uzaklıklar kuş uçuşu</p>' : ""}`;
  const parkBlok = `<section><h2 class="grup">Park</h2>${park ? `<div class="park-k" data-park-satir><span class="p-levha">P</span><span class="metin"><span class="bas">${park.tur === "otopark" ? `Otopark, kat ${String(park.kat ?? 0).replace("-", "−")}` : park.tur ? "Yol kenarı" : "Araban burada"}</span><span class="alt">${[uzak(park), goreceTarih(park.t, simdi)].filter(Boolean).join(" · ")}</span></span><button class="sd duz" data-park="sil" aria-label="Park yerini sil">${g("cop")}</button><button class="dug dug-1" data-park="git">Arabaya yürü</button><button class="dug dug-c" data-park="yap">Yeni park yeri</button></div>`
    : kart(satir({ bas: "Buraya park ettim", alt: "Dönüşte yolunu gösterir", g: "park", buton: 1, da: 'data-park="yap"' }))}</section>`;
  const sonlar = son.length
    ? son.map((y, i) => `<div class="satir yanli" data-kay="son:${i}" style="padding-right:8px">${karo("son")}<button class="metin" data-yer="son:${i}" style="min-height:48px;justify-content:center"><span class="bas">${e(y.ad)}</span><span class="alt">${goreceTarih(y.t, simdi)}</span></button><button class="sd duz" data-menu="${i}" aria-label="${e(y.ad)} seçenekleri" aria-expanded="${menu === i}">${g("daha")}</button></div>`
      + (menu === i ? satir({ bas: "Ev yap", g: "ev", buton: 1, da: `data-eylem="ev:${i}"` }) + satir({ bas: "İş yap", g: "is", buton: 1, da: `data-eylem="is:${i}"` }) + satir({ bas: kayit.some((k) => k.lat === y.lat && k.lon === y.lon) ? "Favorilerden çıkar" : "Favorilere ekle", g: "yerler", buton: 1, da: `data-eylem="kayit:${i}"` }) + satir({ bas: "Listeden sil", g: "cop", buton: 1, da: `data-eylem="sil:${i}"` }) : "")).join("")
    : satir({ bas: "Henüz rota yok", alt: "İlk rotandan sonra burada görünür" });
  const dolu = ev || is || kayit.length;
  return ust("Yerler").replace("</h1>", `</h1>${dolu ? `<button class="tmz ust-d" data-duzen aria-pressed="${duzen}">${ikon(duzen ? '<path d="m5 12.500 4.500 4.500L19 7"/>' : '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/><path d="M13.500 7l3.500 3.500"/>', 20)}${duzen ? "Bitti" : "Düzenle"}</button>` : ""}`) + levha + kart(satir({ bas: "Yer ekle", g: "arti", buton: 1, da: "data-fav-ekle" })) + parkBlok + grup("Son gidilenler", sonlar) + not("Yerler yalnız bu telefonda");
}

// ---- Profil ----
const bas = (ad) => { const k = ad.trim().split(/\s+/).filter(Boolean); if (!k.length) return ""; const il = (x) => [...x][0] ?? ""; return (il(k[0]) + (k.length > 1 ? il(k[k.length - 1]) : "")).toLocaleUpperCase("tr-TR"); };
export function profilHtml({ ad, arac }, ist, { ev, is }, ayKey) {
  const o = ist.ay?.[ayKey]; const var_ = (ist.surus ?? 0) > 0;
  const ayAd = new Date().toLocaleDateString("tr-TR", { month: "long" });
  return ust("Profil").replace('data-sekme="harita" aria-label="Haritaya dön"', 'data-sekme="ayarlar" aria-label="Geri"')
    + kart(`<button class="kimlik" data-islem="kimlik" style="width:100%"><span class="avatar">${ad ? e(bas(ad)) : g("profil")}</span><span class="metin"><span class="bas" style="font-weight:700">${ad ? e(ad) : "Adını ekle"}</span><span class="alt">${arac ? e(arac) : "Araç adı ekle"}</span></span><span class="son">${ok}</span></button>`)
    + grup("Sürüşlerin", var_ ? `<div class="ist ay"><div><b>${sayi(Math.round(ist.km))}</b><span>toplam km</span></div><div><b>${sayi(ist.surus)}</b><span>sürüş</span></div></div>`
      : `<div class="dip" style="padding-top:14px">İlk sürüşten sonra burada görünür</div>`)
    + grup("Bu ay", o ? `<div class="ist ay"><div><b>${sayi(Math.round(o.km))}</b><span>km</span></div><div><b>${sayi(o.surus)}</b><span>sürüş</span></div></div><div class="dip">${ayAd} · ay başından bugüne</div>`
      : `<div class="dip" style="padding-top:14px">Bu ay henüz sürüş yok</div>`)
    + grup("Kısayollar", satir({ bas: "Ev", alt: ev ? e(ev.ad) : "Ev ekle", g: "ev", buton: 1, son: ok, da: ev ? 'data-sekme="yerler"' : 'data-yer-ac="ev"' }) + satir({ bas: "İş", alt: is ? e(is.ad) : "İş ekle", g: "is", buton: 1, son: ok, da: is ? 'data-sekme="yerler"' : 'data-yer-ac="is"' }))
    + not("Veriler yalnız bu telefonda");
}

// ---- Ayarlar ----
const MODLAR = ["car", "pedestrian", "bicycle"], MOD_AD = { car: "Araç", pedestrian: "Yürüyüş", bicycle: "Bisiklet" };
const TEMALAR = ["sistem", "acik", "koyu"], TEMA_AD = { sistem: "Otomatik", acik: "Açık", koyu: "Koyu" };
const SES = ["ac", "uyari", "kapali"];
/** Ses seçimi + Dinle; indirme satırı yalnız sürerken ya da başarısızsa. b.ses: { durum: "iniyor"|"hazir"|"hata", yuzde, atif }. */
const SES_KISI = ["kadin", "erkek"];
function sesGrubu(a, b, sk) {
  const n = b.ses ?? {};
  return blok("Konuşan", seg("sesKisi", ["Kadın", "Erkek"], SES_KISI.indexOf(a.sesKisi), "Ses", sk))
    + (n.durum === "iniyor" && n.yuzde ? satir({ bas: "Ses iniyor", g: "ses", son: `<span class="sayi">%${n.yuzde}</span>` }) : "")
    + (n.durum === "hata" ? satir({ bas: "Ses indirilemedi", g: "yenile", buton: 1, son: '<span class="sayi">Tekrar dene</span>', da: 'data-islem="sesYukle"' }) : "")
    + satir({ bas: "Dinle", alt: "300 metre sonra sağa dönün", g: "ses", buton: !sk, da: 'data-islem="dinle"', dd: sk });
}
/** Sürüş ayarlarının canlı örneği: anahtar değişince küçük sürüş ekranı da değişir. Araç resmi app.js'te [data-ornek-arac] içine konur. */
const ornek = (svg, ust = "", duz = "duz") => `<div class="ornek-k"><div class="ornek" aria-hidden="true"><svg class="${duz}" viewBox="0 0 360 200" preserveAspectRatio="xMidYMax slice">${svg}</svg>${ust}</div></div>`;
/** Rota ayarı örneği: kaç yol çizileceği ve kaçınılan yol türleri. */
function rotaOrnek(a) {
  const Y = ["M36 118C110 118 130 88 190 88S270 58 322 58", "M36 118C60 50 130 40 200 44S290 50 322 58", "M36 118C100 130 230 124 270 104S316 78 322 58"];
  const cip = (ad, yok) => `<span class="o-cip ${yok ? "yok" : ""}">${ad}</span>`;
  return ornek('<path class="o-yesil" d="M0 0h96L0 74ZM300 128l60-24v96H262Z"/><path class="o-sokak" d="M84 0 128 200M168 0l22 200M246 0l12 200M306 0l8 200M0 96l360-44M0 160l360-34M60 34l300-26"/>' + Y.slice(0, a.alt).map((d, i) => `<path class="o-alt ${i ? "" : "ana"}" d="${d}"/>`).reverse().join("") + '<circle class="o-bas" cx="36" cy="118" r="8"/><circle class="o-son" cx="322" cy="58" r="11"/>',
    a.mod === "car" ? `<span class="o-cipler">${cip("Ücretli yol", a.ucretli)}${cip("Feribot", a.feribot)}</span>` : ""); // kaçınma yalnız araçta geçerli
}
/** Ses ayarı örneği: dönüşe yaklaşırken hangi cümle okunur (AnonsMotoru.kt: yalnız uyarıda yalnız "şimdi"). */
function sesOrnek(a) {
  const soz = [["Şimdi sağa dönün", 84, a.ses !== "kapali"], ["100 metre sonra sağa dönün", 126, a.ses === "ac"], ["500 metre sonra sağa dönün", 168, a.ses === "ac"]];
  return ornek('<path class="o-serit" d="M50 210V72Q50 50 72 50H370"/><path class="o-gidis kenar" d="M50 210V72Q50 50 72 50H322"/><path class="o-gidis" d="M50 210V72Q50 50 72 50H322"/><path class="o-ucu" d="M320 36l22 14-22 14Z"/>' + soz.map(([m, ky, ac]) => `<g class="o-soz ${ac ? "" : "sus"}"><circle cx="50" cy="${ky}" r="7"/><path d="M70 ${ky}h16"/><text x="94" y="${ky + 6}">${m}</text></g>`).join(""));
}
/** Harita ayarı örneği: 3B bina, trafik rengi ve dönüş levhası; tema ile büyük yazı bütün uygulamayla birlikte değişir. */
function haritaOrnek(a, trafik) {
  const bina = a.bina3b ? BINA_3B : '<path class="o-bina" d="m262 128 40-6 20 14-46 8ZM310 152l50-6v26l-30 4ZM56 122h34l-8 14H48ZM0 118h38l-10 16H0Z"/>';
  return ornek(`<path class="o-yesil" d="M0 150 84 132 44 200H0Z"/>${bina}<path class="o-yol" d="M60 200 164 40h32L300 200Z"/>${trafik && a.trafik ? '<defs><linearGradient id="trSol" x2="0" y2="1"><stop offset=".3" stop-color="#e8a13a"/><stop offset=".62" stop-color="#d3222a"/></linearGradient><linearGradient id="trSag" x2="0" y2="1"><stop offset=".34" stop-color="#e8a13a"/><stop offset=".6" stop-color="#2c9a63"/></linearGradient></defs><path class="o-tr" fill="url(#trSol)" d="M114 200 172 40h4L146 200Z"/><path class="o-tr" fill="url(#trSag)" d="M214 200 184 40h4L246 200Z"/>' : ""}<path class="o-cizgi" d="M180 200V40"/>`, '<span class="o-don levha"><svg viewBox="0 0 24 24"><path d="M6 21V12a3 3 0 0 1 3-3h9M13.5 4l5 5-5 5"/></svg><span><b>300 m</b>Barbaros Blv.</span></span>', "");
}
const BINA_3B = '<path class="o-bina" d="M272 78h38v62h-38ZM322 98h48v72h-48ZM56 80h34v50H56ZM-4 66h44v62H-4Z"/><path class="o-yan" d="m272 78-14 10v44l14 8ZM322 98l-16 12v48l16 12ZM90 80l13 9v34l-13 7ZM40 66l10 8v46l-10 8Z"/>';
function surusOrnek(a) {
  const k = a.yon === "kuzey"; // Kuzey: harita düz, tam tepeden; gidiş yönü: eğik bakış (app.js KUZEY ile aynı)
  const zemin = k ? '<path class="o-yesil" d="M0 0h118L0 128Z"/><path class="o-bina" d="m296 92 34 24-24 34-34-24ZM340 20l20 14v44l-44-31ZM150 0h52l-34 48-36-25ZM30 140l34 24-25 36H0v-17Z"/>' : '<path class="o-yesil" d="M0 150 84 132 44 200H0Z"/>' + BINA_3B;
  const yol = k ? ["M97 220 250-20h84L181 220Z", "M139 220 292-20", "M146 220 299-20h24L170 220Z"] : ["M60 200 164 40h32L300 200Z", "M180 200V40", "M206 200 183.5 40h7L268 200Z"];
  return `<div class="ornek-k"><div class="ornek" aria-hidden="true"><svg class="${k ? "duz" : ""}" viewBox="0 0 360 200" preserveAspectRatio="xMidYMax slice">${zemin}<path class="o-yol" d="${yol[0]}"/><path class="o-cizgi" d="${yol[1]}"/><path class="o-rota" d="${yol[2]}"/></svg><span class="o-arac ${k ? "kuzey" : ""}" data-ornek-arac="${k ? "0,32.5,15.5" : "65,0,18"}"></span>`
    + (a.kamera ? '<span class="o-kam levha sehir"><svg viewBox="0 0 24 24"><path d="M3 7.5h11.5v7H3zM14.5 9.5 21 6.5v9l-6.5-3M8 14.5V20M5 20h6"/></svg>400 m</span>' : "")
    + (a.sinirUyari ? `<span class="o-ses">${g("ses")}${50 + a.sinirPay} üstünde</span>` : "")
    + (a.hizGoster ? '<span class="o-hiz"><b>62</b><i>50</i></span>' : "") + "</div></div>"; // sınır aşılınca hız her zaman kırmızıdır; anahtar yalnız sesi açar
}
/** b: { surum, onbellekMB, guncelleme, lisansAcik, wakeLock, sonSayisi } — çalışma anı bilgisi (uydurma yok: bilinmiyorsa null). */
export function ayarGruplari(a, b) {
  const sk = a.ses === "kapali", arac = a.mod === "car";
  return {
    rota: { ad: "Rota", g: "rota", oz: `${MOD_AD[a.mod]} · ${arac && a.ucretli ? "ücretli yoldan kaçın · " : ""}${a.alt} rota`, ac: "",
      ic: () => rotaOrnek(a) + grup("Varsayılan", blok("Ulaşım", seg("mod", ["Araç", "Yürüyüş", "Bisiklet"], MODLAR.indexOf(a.mod), "Varsayılan ulaşım")))
        + grup("Kaçın", satir({ bas: "Ücretli yol", alt: arac ? undefined : "Yalnız araçta", son: salter("ucretli", a.ucretli, !arac, "Ücretli yol"), dd: !arac }) + satir({ bas: "Feribot", alt: arac ? undefined : "Yalnız araçta", son: salter("feribot", a.feribot, !arac, "Feribot"), dd: !arac }))
        + grup("Seçenekler", blok("Gösterilecek rota sayısı", seg("alt", ["1", "2", "3"], a.alt - 1, "Rota sayısı")))
        + grup("Yol maliyeti", satir({ bas: "Yakıt tüketimi", alt: "100 kilometrede kaç litre", g: "arac", buton: 1, son: `<span class="sayi">${a.yakitL ?? "Ekle"}</span>`, da: 'data-islem="yakitL"' })
          + satir({ bas: "Yakıt fiyatı", alt: "Litresi kaç TL", g: "arac", buton: 1, son: `<span class="sayi">${a.yakitTL ?? "Ekle"}</span>`, da: 'data-islem="yakitTL"' })) },
    ses: { ad: "Sesli yönlendirme", g: "ses", oz: sk ? "Kapalı" : `${a.ses === "uyari" ? "Yalnız uyarı" : "Açık"} · ses düzeyi ${a.duzey}`, ac: "",
      ic: () => sesOrnek(a) + grup("Anons", blok("Sesli yönlendirme", seg("ses", ["Açık", ["Yalnız uyarı", "Uyarı"], "Kapalı"], SES.indexOf(a.ses), "Sesli yönlendirme"), a.ses === "uyari" ? "Dönüş anı, çatal, yeni yol" : "")
        + blok("Ses düzeyi", `<div style="display:flex;align-items:center;gap:8px"><button class="sd duz" data-adim="duzey:-10" aria-label="Kıs" ${sk ? "disabled" : ""}>${g("eksi")}</button>${kay("duzey", "Ses düzeyi", a.duzey, 0, 100, sk)}<button class="sd duz" data-adim="duzey:10" aria-label="Aç" ${sk ? "disabled" : ""}>${g("arti")}</button></div>`, sk ? "–" : a.duzey))
        + grup("Ses", sesGrubu(a, b, sk)) },
    harita: { ad: "Harita", g: "harita", oz: `${TEMA_AD[a.tema]} tema · 3B bina ${a.bina3b ? "açık" : "kapalı"}`, ac: "",
      ic: () => haritaOrnek(a, b.trafikVar) + grup("Görünüm", blok("Tema", seg("tema", ["Otomatik", "Açık", "Koyu"], TEMALAR.indexOf(a.tema), "Tema"), "Otomatik: gün batınca koyu") + satir({ bas: "3B bina", son: salter("bina3b", a.bina3b, 0, "3B bina") }) + satir({ bas: "Büyük yazı", son: salter("buyukYazi", a.buyukYazi, 0, "Büyük yazı") })
        + (b.trafikVar ? satir({ bas: "Trafik katmanı", alt: "Yollarda anlık yoğunluk (renkli çizgi)", son: salter("trafik", a.trafik, 0, "Trafik katmanı") }) : "")) },
    arac: { ad: "Aracın", g: "arac", oz: [ARACLAR.find((x) => x[0] === a.arac)?.[1] ?? "Sedan", a.arac === "taksi" ? "" : (RENKLER.find((x) => x[0] === a.aracRenk) ?? RENKLER[0])[1].toLocaleLowerCase("tr-TR")].filter(Boolean).join(", "), ac: "",
      ic: () => `<div class="arac-izgara" role="radiogroup" aria-label="Araç">${ARACLAR.map(([k, ad]) => `<button role="radio" data-arac="${k}" aria-checked="${k === a.arac}"><canvas width="240" height="150" aria-hidden="true"></canvas><span>${ad}</span></button>`).join("")}</div>`
        + (a.arac === "taksi" ? "" : `<h2 class="grup">Renk</h2><div class="renkler" role="radiogroup" aria-label="Renk">${RENKLER.map(([k, ad, r]) => `<button role="radio" data-arac-renk="${k}" aria-checked="${k === a.aracRenk}" aria-label="${ad}"><i style="background:${r}"></i></button>`).join("")}</div>`) },
    surus: { ad: "Sürüş", g: "git", oz: `Hız göstergesi ${a.hizGoster ? "açık" : "kapalı"} · takip ${a.takipS ? a.takipS + " sn" : "kapalı"}`, ac: "",
      ic: () => surusOrnek(a) + grup("Ekranda", satir({ bas: "Hız göstergesi", son: salter("hizGoster", a.hizGoster, 0, "Hız göstergesi") })
        + satir({ bas: "Sabit hız kameraları", alt: "Yalnız bilinen noktalar, hepsi değil", son: salter("kamera", a.kamera, 0, "Sabit hız kameraları") })
        + blok("Haritanın üstü", seg("yon", ["Gidiş yönü", "Kuzey"], a.yon === "kuzey" ? 1 : 0, "Haritanın üstü")))
        + grup("Uyarı", satir({ bas: "Hız sınırı uyarısı", alt: "Sınır aşılınca sesli uyarı (30 sn'de bir)", son: salter("sinirUyari", a.sinirUyari, 0, "Hız sınırı uyarısı") })
        + (a.sinirUyari ? blok("Uyarı payı", seg("sinirPay", ["Yok", "+5 km/sa", "+10 km/sa"], [0, 5, 10].indexOf(a.sinirPay), "Hız uyarısı payı")) : ""))
        + grup("Yolda", blok("Takibe otomatik dönüş", seg("takipS", ["5 sn", "10 sn", "Kapalı"], [5, 10, 0].indexOf(a.takipS), "Takibe dönüş"))
        + satir({ bas: "Ekranı açık tut", alt: b.wakeLock ? undefined : "Bu tarayıcı ekranı açık tutmayı desteklemiyor", son: salter("ekranAcik", a.ekranAcik && b.wakeLock, !b.wakeLock, "Ekranı açık tut"), dd: !b.wakeLock })) },
    gizlilik: { ad: "Gizlilik ve veri", g: "kilit", oz: b.onbellekMB == null ? "Kayıtlar bu telefonda" : `Önbellek ${b.onbellekMB} MB`, ac: "Kayıtlar bu telefonda; hesap yok. Arama ve rota için konumun TomTom'a, hava için rota noktaları Open-Meteo'ya gider. Otopark doluluğu İBB'den alınır, konumun gönderilmez.",
      ic: () => grup("Bu telefonda", `<div class="ist ay"><div><b>${sayi(b.sonSayisi)}</b><span>son gidilen</span></div><div><b>${b.onbellekMB == null ? "–" : sayi(b.onbellekMB)}</b><span>MB önbellek</span></div></div>`)
        + grup("Yedek", satir({ bas: "Yedek al", alt: "Yerlerin ve ayarların tek dosyada", g: "al", buton: 1, son: ok, da: 'data-islem="yedekAl"' }) + satir({ bas: "Yedeği yükle", g: "yukle", buton: 1, son: ok, da: 'data-islem="yedekYukle"' }))
        + grup("Veri", satir({ bas: "Son gidilenleri sil", alt: "Son konum ve alışkanlıklar da silinir", g: "cop", buton: 1, da: 'data-islem="sil"' })
          + satir({ bas: "Önbelleği temizle", g: "cop", buton: 1, son: b.onbellekMB == null ? "" : `<span class="sayi">${b.onbellekMB} MB</span>`, da: 'data-islem="onbellek"' })) },
    hakkinda: { ad: "Hakkında", g: "bilgi", oz: b.surum ? `Sürüm ${b.surum}` : "Sapak", ac: "",
      ic: () => kart(`<div class="kimlik"><img class="avatar" src="simge/sapak-192.png" alt=""><div class="metin"><span class="bas" style="font-weight:700">Sapak</span><span class="alt">Ücretsiz yol arkadaşın</span></div></div>`)
        + grup("Uygulama", (b.guncellemeHazir ? satir({ bas: "Güncelleme hazır", alt: "Yeni sürüm indi · dokununca yüklenir", g: "yenile", buton: 1, son: ok, da: 'data-islem="yukle"' }) : "")
          + satir({ da: 'data-olcu="1"', bas: "Sürüm", son: `<span class="sayi">${e(b.surum || "–")}</span>` }) + (b.olcu ? satir({ bas: "Ekran ölçüsü", alt: `<span class="sayi">${e(b.olcu)}</span>` }) : "")
          + satir({ bas: "Güncelleme denetle", alt: b.guncelleme ? e(b.guncelleme) : undefined, g: "yenile", buton: 1, son: ok, da: 'data-islem="guncelle"' })
          + satir({ bas: "Yenilikler", alt: `${(b.yenilikler ?? []).length} sürüm`, g: "liste", buton: 1, son: ok, da: 'data-git="yenilikler"' })
          + satir({ bas: "Lisanslar ve atıflar", alt: "OpenStreetMap · OpenFreeMap · MapLibre · TomTom · Open-Meteo · Overpass · Yazgı", g: "bilgi", buton: 1, son: ok, da: 'data-islem="lisans"' })
          + (b.lisansAcik ? satir({ bas: "© OpenStreetMap katkıcıları (ODbL)", alt: "Harita verisi: OpenFreeMap · Rota ve arama: © TomTom · Hava: Open-Meteo.com (CC BY 4.0) · Otopark doluluğu: İSPARK, İBB Açık Veri Portalı · Harita çizimi: MapLibre GL JS (BSD-3) · Yazı tipi: Overpass (SIL OFL 1.1)" + " · Ses: Yazgı TTS 1 (Erkam Kavak, Apache-2.0) ile bilgisayarda üretildi, gerçek bir kişiye ait değil" }) : "")) },
  };
}
// Yenilikler (taslak A): madde = {metin, satir?, simge, ton}, sürümün simgesi isteğe bağlı; simgesi sette yoksa "bilgi" (ham ad/boş karo çıkmaz).
const gunAd = (t) => new Date(t + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
const yenilikListe = (ms) => `<ul class="yl">${ms.map((m) => `<li><span class="karo t-${e(m.ton)}">${g(G[m.simge] ? m.simge : "bilgi")}</span><span>${m.satir ? `<b>${e(m.metin)}</b><small>${e(m.satir)}</small>` : e(m.metin)}</span></li>`).join("")}</ul>`;
const yenilikBas = (y, h) => `<div class="yeni-bas"><span class="levha">${g(G[y.simge] ? y.simge : G[y.maddeler[0].simge] ? y.maddeler[0].simge : "bilgi")}</span><div><small>${h === "h2" ? "Yenilikler, " : ""}${gunAd(y.tarih)}</small><${h}${h === "h2" ? ' id="yenilikBas"' : ""}>${e(y.baslik)}</${h}></div></div>`;
/** Güncellemeden sonraki sayfa (Pano düzeni): sürümün simgesi, tarihi, başlığı; altında kısa başlık + tek satır (düğmeler index.html'de). */
export const yenilikAcilis = (y) => yenilikBas(y, "h2") + yenilikListe(y.maddeler);
/** Tüm geçmiş (yenilikler.json, en yeni üstte), aynı düzende. Geri: Hakkında'ya. */
export const yenilikSayfasi = (liste) => ust("Yenilikler", 1).replace("data-geri", 'data-git="hakkinda"') + liste.map((y) => `<section class="durak">${yenilikBas(y, "h3")}${yenilikListe(y.maddeler)}</section>`).join("");
/** Eski iPhone kurulumu: iOS ana ekrandaki simgeyi ve saat çubuğu ayarını güncellemeyle değiştirmez, bir kez yeniden eklemek gerekir. Eski simge en son silinir: kayıtlar o ana dek durur. */
const kurulumSayfasi = () => ust("Yeni simgeyi al", 1) + '<p class="alt-bas">iPhone simgeyi kendisi yenilemez. Bir kez yeniden eklemen yeterli.</p>' + kart([
  satir({ bas: "1. Yedek al", alt: "Dosyalar'a Kaydet'i seç", g: "al", buton: 1, son: ok, da: 'data-islem="yedekAl"' }),
  satir({ bas: "2. Adresi kopyala", alt: "Safari'de adres çubuğuna yapıştır", g: "kopya", buton: 1, son: ok, da: 'data-islem="adres"' }),
  satir({ bas: "3. Ana Ekrana Ekle", alt: "Safari'de Paylaş'a dokununca çıkar", g: "telefon" }),
  satir({ bas: "4. Yedeği yükle", alt: "Yeni Sapak'ta Ayarlar, Gizlilik ve veri", g: "yukle" }),
  satir({ bas: "5. Eski simgeyi sil", alt: "Yerlerini yeni Sapak'ta gördükten sonra", g: "cop" })].join(""));
export function ayarlarHtml(a, alt, b) {
  if (alt === "yenilikler") return yenilikSayfasi(b.yenilikler ?? []);
  if (alt === "kurulum") return kurulumSayfasi();
  const gr = ayarGruplari(a, b);
  if (alt && gr[alt]) { const x = gr[alt]; return ust(x.ad, 1) + (x.ac ? `<p class="alt-bas">${x.ac}</p>` : "") + x.ic(); }
  const hizli = grup("Hızlı", blok("Sesli yönlendirme", seg("ses", ["Açık", ["Yalnız uyarı", "Uyarı"], "Kapalı"], SES.indexOf(a.ses), "Sesli yönlendirme kısayol")) + blok("Harita teması", seg("tema", ["Otomatik", "Açık", "Koyu"], TEMALAR.indexOf(a.tema), "Tema kısayol")));
  const liste = grup("Tüm ayarlar", Object.entries(gr).map(([k, v]) => satir({ bas: v.ad, alt: v.oz, g: v.g, buton: 1, son: ok, da: `data-git="${k}"` })).join(""));
  return ust("Ayarlar") + (b.eskiKurulum ? grup("Bu iPhone", satir({ bas: "Yeni simgeyi al", alt: "Ekran da tam oturur", g: "telefon", buton: 1, son: ok, da: 'data-git="kurulum"' })) : "") + hizli + liste + grup("Sen", satir({ bas: "Profil ve sürüşlerin", g: "profil", buton: 1, son: ok, da: 'data-sekme="profil"' })) + not("Hesap yok · ayarlar yalnız bu telefonda");
}
