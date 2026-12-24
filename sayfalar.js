// Profil / Yerler / Ayarlar ekranları (taslak P/index.html bileşenleri). Veri tek yerel kaynaktan (depo.js); veri yoksa boş durum,
// altyapısı olmayan seçenek devre dışı + kısa neden. Olaylar app.js'te data-* ile temsil edilir (burada yalnız HTML).
import { goreceTarih } from "./depo.js";

const G = {
  harita: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
  yerler: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  profil: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
  ayarlar: '<path d="M3 6h18M3 12h18M3 18h18"/><circle class="d" cx="15" cy="6" r="2.6"/><circle class="d" cx="8" cy="12" r="2.6"/><circle class="d" cx="14" cy="18" r="2.6"/>',
  ev: '<path d="M4 11 12 4l8 7v9H4Z"/><path d="M10 20v-5h4v5"/>', is: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  park: '<path d="M8 20V4h5a4.5 4.5 0 0 1 0 9H8"/>', son: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', arti: '<path d="M12 5v14M5 12h14"/>', eksi: '<path d="M5 12h14"/>',
  ok: '<path d="M9 6l6 6-6 6"/>', geri: '<path d="M15 6l-6 6 6 6"/>', daha: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  cop: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', yenile: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
  ses: '<path d="M4 9h4l5-4v14l-5-4H4Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
  rota: '<circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="5.5" r="2.5"/><path d="M7.5 16.5c3-1 3-4.5 6-6s2.5-2 3-3"/>',
  arac: '<path d="M3.5 14 5.4 8.4A2.2 2.2 0 0 1 7.5 7h9a2.2 2.2 0 0 1 2.1 1.4l1.9 5.6v4.5a1 1 0 0 1-1 1H18a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1z"/><path d="M3.5 14h17"/>',
  kilit: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', bilgi: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  telefon: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', git: '<path d="M20 4 3.5 11l7.2 2.3L13 20.5z"/>',
  uyari: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
  hava: '<path d="M7.5 14.5a4 4 0 0 1-.4-7.98A5.5 5.5 0 0 1 17.6 8.3a3.1 3.1 0 0 1-.6 6.2Z"/><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/>',
};
export const YENILIK_SIMGELERI = Object.keys(G);
export const sekmeSimge = (k) => G[k];
export const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const g = (n, c = "") => `<svg class="gl ${c}" viewBox="0 0 24 24" aria-hidden="true">${G[n].replace(/class="d"/g, 'fill="var(--kart)"')}</svg>`;
const karo = (n) => `<span class="karo">${g(n)}</span>`;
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
const ust = (b, geri) => `<div class="ust">${geri ? `<button class="sd" data-geri aria-label="Geri">${g("geri")}</button>` : ""}<h1>${b}</h1></div>`;
const not = (m) => `<p class="not">${g("telefon")}${m}</p>`;

// ---- Yerler ----
export function yerlerHtml({ ev, is, son, kayit = [], park = null }, simdi = new Date(), menu = -1) {
  const parkBlok = grup("Park", (park ? `<div class="satir yanli" style="padding-right:8px" data-park-satir>${karo("park")}<span class="metin"><span class="bas">${e(park.ad)}</span><span class="alt">${goreceTarih(park.t, simdi)}</span></span><button class="sd duz" data-park="sil" aria-label="Park yerini sil">${g("cop")}</button></div>`
    + satir({ bas: "Oraya git", alt: "Yürüme rotası", g: "git", buton: 1, da: 'data-park="git"' }) : "") + satir({ bas: "Buraya park ettim", alt: "Şu anki konumunu kaydeder", g: "park", buton: 1, da: 'data-park="yap"' }));
  const ikili = `<div class="kisa-ikili">${[["ev", "Ev", ev], ["is", "İş", is]].map(([k, ad, y]) =>
    `<button class="kart" data-yer="${k}">${karo(k)}<span class="metin"><span class="bas" style="font-weight:700">${ad}</span><span class="alt">${y ? e(y.ad) : `${ad} ekle`}</span></span></button>`).join("")}</div>`;
  const sonlar = son.length
    ? son.map((y, i) => `<div class="satir yanli" style="padding-right:8px">${karo("son")}<button class="metin" data-yer="son:${i}" style="min-height:48px;justify-content:center"><span class="bas">${e(y.ad)}</span><span class="alt">${goreceTarih(y.t, simdi)}</span></button><button class="sd duz" data-menu="${i}" aria-label="${e(y.ad)} seçenekleri" aria-expanded="${menu === i}">${g("daha")}</button></div>`
      + (menu === i ? satir({ bas: "Ev yap", g: "ev", buton: 1, da: `data-eylem="ev:${i}"` }) + satir({ bas: "İş yap", g: "is", buton: 1, da: `data-eylem="is:${i}"` }) + satir({ bas: kayit.some((k) => k.lat === y.lat && k.lon === y.lon) ? "Kayıttan çıkar" : "Kayıtlı yap", g: "yerler", buton: 1, da: `data-eylem="kayit:${i}"` }) + satir({ bas: "Listeden sil", g: "cop", buton: 1, da: `data-eylem="sil:${i}"` }) : "")).join("")
    : satir({ bas: "Henüz rota yok", alt: "İlk rotandan sonra burada görünür" });
  const degis = [["ev", "Ev", ev], ["is", "İş", is]].filter((x) => x[2]).map(([k, ad]) => satir({ bas: `${ad} adresini değiştir`, g: k, buton: 1, da: `data-yer-ac="${k}"` })).join(""); // dolu Ev/İş: kart rotaya gider, değiştirme ayrı satır
  return ust("Yerler") + parkBlok + ikili + (degis ? kart(degis) : "") + grup(`Son gidilenler${son.length ? ` · <span class="sayi">${son.length}</span>` : ""}`, sonlar)
    + not("Yerler yalnız bu telefonda · en çok 10 son hedef");
}

// ---- Profil ----
const bas = (ad) => { const k = ad.trim().split(/\s+/).filter(Boolean); if (!k.length) return ""; const il = (x) => [...x][0] ?? ""; return (il(k[0]) + (k.length > 1 ? il(k[k.length - 1]) : "")).toLocaleUpperCase("tr-TR"); };
export function profilHtml({ ad, arac }, ist, { ev, is }, ayKey) {
  const o = ist.ay?.[ayKey]; const var_ = (ist.surus ?? 0) > 0;
  const ayAd = new Date().toLocaleDateString("tr-TR", { month: "long" });
  return ust("Profil")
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
/** Ses seçimi: doğal (nöral) ya da cihaz sesi + liste + Dinle. b.noral: { durum: "yok"|"iniyor"|"yukleniyor"|"hazir"|"yavas"|"hata", yuzde, mb, rtf }; b.sesler: [{ uri, ad }]. */
function sesGrubu(a, b, sk) {
  const n = b.noral || { durum: "yok", mb: 0 }, cihaz = a.sesTur === "cihaz", var_ = !!b.sesler?.length, indirilebilir = n.durum === "yok" || n.durum === "hata";
  const durumMetni = { yok: `${n.mb} MB indirilir (mobil veride dikkat), sonra çevrimdışı çalışır`, iniyor: `İndiriliyor %${Math.round((n.yuzde || 0) * 100)}`, yukleniyor: "Hazırlanıyor…", hazir: `Hazır${n.rtf != null ? ` · ${n.rtf.toFixed(2)}x gerçek zaman` : ""}`,
    yavas: `Bu cihazda yavaş (${(n.rtf ?? 0).toFixed(2)}x), cihaz sesi kullanılıyor`, hata: "İndirilemedi, cihaz sesi kullanılıyor" }[n.durum] || "";
  const noralSatir = cihaz ? "" : satir({ bas: "Doğal ses (nöral)", alt: e(durumMetni), g: "ses", buton: indirilebilir, son: indirilebilir ? '<span class="sayi">İndir</span>' : "", da: 'data-islem="noralIndir"' });
  const liste = cihaz ? (var_ ? b.sesler.map((v) => satir({ bas: e(v.ad), g: "ses", buton: 1, son: `<span class="sayi">${v.uri === b.sesSecili ? "Seçili" : ""}</span>`, da: `data-islem="sesAd:${e(v.uri)}"` })).join("") : satir({ bas: "Türkçe cihaz sesi bulunamadı", alt: "Telefon ayarlarından Türkçe konuşma sesi indir" })) : "";
  return blok("Ses", seg("sesTur", [["Doğal ses (nöral)", "Doğal"], ["Cihaz sesi", "Cihaz"]], cihaz ? 1 : 0, "Ses türü", sk)) + noralSatir + liste
    + satir({ bas: "Dinle", alt: "Üç yüz metre sonra, sağa dönün.", g: "ses", buton: !sk, da: 'data-islem="dinle"', dd: sk });
}
/** b: { surum, onbellekMB, guncelleme, lisansAcik, wakeLock, sonSayisi } — çalışma anı bilgisi (uydurma yok: bilinmiyorsa null). */
export function ayarGruplari(a, b) {
  const sk = a.ses === "kapali";
  return {
    rota: { ad: "Rota", g: "rota", oz: `${MOD_AD[a.mod]} · ${a.ucretli ? "ücretli yoldan kaçın · " : ""}${a.alt} rota`, ac: "Rotayı nasıl seçeceğini burada belirlersin.", sayi: 8,
      ic: () => grup("Varsayılan", blok("Varsayılan mod", seg("mod", ["Araç", ["Yürüyüş", "Yürü"], ["Bisiklet", "Bisik."]], MODLAR.indexOf(a.mod), "Varsayılan mod")))
        + grup("Kaçın", satir({ bas: "Ücretli yol", son: salter("ucretli", a.ucretli, 0, "Ücretli yol") }) + satir({ bas: "Feribot", son: salter("feribot", a.feribot, 0, "Feribot") })
          + satir({ bas: "Zor ve dar sokak", alt: "Bu sürümde zor sokak verisi yok", son: salter("zor", false, 1, "Zor ve dar sokak"), dd: 1 })
          + satir({ bas: "Dik yokuş", alt: "Eğim verisi bu sürümde yok", son: salter("yokus", false, 1, "Dik yokuş"), dd: 1 }))
        + grup("Seçenekler", blok("Alternatif rota sayısı", seg("alt", ["1", "2", "3"], a.alt - 1, "Alternatif sayısı")))
        + grup("Yol maliyeti", satir({ bas: "Yakıt tüketimi", alt: "L/100 km · boşsa maliyet gösterilmez", g: "arac", buton: 1, son: `<span class="sayi">${a.yakitL ?? "Ekle"}</span>`, da: 'data-islem="yakitL"' })
          + satir({ bas: "Yakıt fiyatı", alt: "TL/L", g: "arac", buton: 1, son: `<span class="sayi">${a.yakitTL ?? "Ekle"}</span>`, da: 'data-islem="yakitTL"' })) },
    ses: { ad: "Sesli yönlendirme", g: "ses", oz: sk ? "Kapalı" : `${a.ses === "uyari" ? "Yalnız uyarı" : "Açık"} · ses düzeyi ${a.duzey}`, ac: "Anonsların ne zaman ve nasıl okunacağı.", sayi: 8,
      ic: () => grup("Anons", blok("Sesli yönlendirme", seg("ses", ["Açık", ["Yalnız uyarı", "Uyarı"], "Kapalı"], SES.indexOf(a.ses), "Sesli yönlendirme"))
        + blok("Ses düzeyi", `<div style="display:flex;align-items:center;gap:8px"><button class="sd duz" data-adim="duzey:-10" aria-label="Kıs" ${sk ? "disabled" : ""}>${g("eksi")}</button>${kay("duzey", "Ses düzeyi", a.duzey, 0, 100, sk)}<button class="sd duz" data-adim="duzey:10" aria-label="Aç" ${sk ? "disabled" : ""}>${g("arti")}</button></div>`, sk ? "–" : a.duzey)
        + blok("Konuşma hızı", `<div style="display:flex;align-items:center;gap:8px"><button class="sd duz" data-adim="hiz:-0.1" aria-label="Yavaşlat" ${sk ? "disabled" : ""}>${g("eksi")}</button>${kay("hiz", "Konuşma hızı", a.hiz, 0.7, 1.4, sk)}<button class="sd duz" data-adim="hiz:0.1" aria-label="Hızlandır" ${sk ? "disabled" : ""}>${g("arti")}</button></div>`, sk ? "–" : `${a.hiz.toFixed(1).replace(".", ",")}x`)
        + satir({ bas: "Sokak adını oku", alt: "Anons metni ortak motorda, ayarı yok", son: salter("sokak", false, 1, "Sokak adını oku"), dd: 1 })
        + satir({ bas: "Müziği kıs", alt: "Tarayıcı müzik sesini denetleyemez", son: salter("muzik", false, 1, "Müziği kıs"), dd: 1 })
        + satir({ bas: "Erken anons", alt: "Daha ayrıntılı anons", son: salter("erken", a.erken, sk, "Erken anons"), dd: sk }))
        + grup("Ses", sesGrubu(a, b, sk)) },
    harita: { ad: "Harita", g: "harita", oz: `${TEMA_AD[a.tema]} tema · 3B bina ${a.bina3b ? "açık" : "kapalı"}`, ac: "Haritanın görünüşü.", sayi: b.trafikVar ? 3 : 2,
      ic: () => grup("Görünüm", blok("Tema", seg("tema", [["Otomatik (gün doğumu/batımı)", "Otomatik"], "Açık", "Koyu"], TEMALAR.indexOf(a.tema), "Tema")) + satir({ bas: "3B bina", son: salter("bina3b", a.bina3b, 0, "3B bina") })
        + (b.trafikVar ? satir({ bas: "Trafik katmanı", alt: "Yollarda anlık yoğunluk (renkli çizgi)", son: salter("trafik", a.trafik, 0, "Trafik katmanı") }) : "")) },
    surus: { ad: "Sürüş", g: "arac", oz: `Hız göstergesi ${a.hizGoster ? "açık" : "kapalı"} · takip ${a.takipS ? a.takipS + " sn" : "kapalı"}`, ac: "Sürüş ekranında ne görüneceği.", sayi: 4,
      ic: () => grup("Sürüş ekranı", satir({ bas: "Hız göstergesi", son: salter("hizGoster", a.hizGoster, 0, "Hız göstergesi") })
        + satir({ bas: "Hız sınırı uyarısı", alt: "Sınır aşılınca sesli uyarı (30 sn'de bir)", son: salter("sinirUyari", a.sinirUyari, 0, "Hız sınırı uyarısı") })
        + blok("Takibe otomatik dönüş", seg("takipS", ["5 sn", "10 sn", "Kapalı"], [5, 10, 0].indexOf(a.takipS), "Takibe dönüş"))
        + satir({ bas: "Ekranı açık tut", alt: b.wakeLock ? undefined : "Bu tarayıcı ekranı açık tutmayı desteklemiyor", son: salter("ekranAcik", a.ekranAcik && b.wakeLock, !b.wakeLock, "Ekranı açık tut"), dd: !b.wakeLock })) },
    gizlilik: { ad: "Gizlilik ve veri", g: "kilit", oz: b.onbellekMB == null ? "Kayıtlar bu telefonda" : `Önbellek ${b.onbellekMB} MB`, ac: "Kayıtlar bu telefonda; hesap yok. Arama ve rota için konumun TomTom'a, hava için rota noktaları Open-Meteo'ya gider.", sayi: 3,
      ic: () => grup("Bu telefonda", `<div class="ist ay"><div><b>${sayi(b.sonSayisi)}</b><span>son gidilen</span></div><div><b>${b.onbellekMB == null ? "–" : sayi(b.onbellekMB)}</b><span>MB önbellek</span></div></div>`)
        + grup("Veri", satir({ bas: "Son gidilenleri sil", alt: "Son konum da silinir, geri alınamaz", g: "cop", buton: 1, da: 'data-islem="sil"' })
          + satir({ bas: "Hata raporu gönder", alt: "Gönderim hizmeti henüz yok; hata kaydı yalnız bu telefonda", son: salter("rapor", false, 1, "Hata raporu"), dd: 1 })
          + satir({ bas: "Önbelleği temizle", g: "yenile", buton: 1, son: b.onbellekMB == null ? "" : `<span class="sayi">${b.onbellekMB} MB</span>`, da: 'data-islem="onbellek"' })) },
    hakkinda: { ad: "Hakkında", g: "bilgi", oz: b.surum ? `Sürüm ${b.surum}` : "Sapak", ac: "", sayi: 4,
      ic: () => kart(`<div class="kimlik"><span class="avatar">${g("git")}</span><div class="metin"><span class="bas" style="font-weight:700">Sapak</span><span class="alt">Zor sokaklardan kaçınan ücretsiz navigasyon</span></div></div>`)
        + grup("Uygulama", (b.guncellemeHazir ? satir({ bas: "Güncelleme hazır", alt: "Yeni sürüm indi · dokununca yüklenir", g: "yenile", buton: 1, son: ok, da: 'data-islem="yukle"' }) : "")
          + satir({ da: 'data-olcu="1"', bas: "Sürüm", son: `<span class="sayi">${e(b.surum || "–")}</span>` }) + (b.olcu ? satir({ bas: "Ekran ölçüsü", alt: `<span class="sayi">${e(b.olcu)}</span>` }) : "")
          + satir({ bas: "Güncelleme denetle", alt: b.guncelleme ? e(b.guncelleme) : undefined, g: "yenile", buton: 1, son: ok, da: 'data-islem="guncelle"' })
          + satir({ bas: "Yenilikler", alt: `${(b.yenilikler ?? []).length} sürüm`, g: "yenile", buton: 1, son: ok, da: 'data-git="yenilikler"' })
          + satir({ bas: "Lisanslar ve atıflar", alt: "OpenStreetMap · OpenFreeMap · MapLibre · TomTom · Open-Meteo · Inter · zerre-tts", g: "bilgi", buton: 1, son: ok, da: 'data-islem="lisans"' })
          + (b.lisansAcik ? satir({ bas: "© OpenStreetMap katkıcıları (ODbL)", alt: "Harita verisi: OpenFreeMap · Rota ve arama: © TomTom · Hava: Open-Meteo.com (CC BY 4.0) · Harita çizimi: MapLibre GL JS (BSD-3) · Yazı tipi: Inter (SIL OFL 1.1) · Doğal ses: zerre-tts (Apache-2.0, erkint/zerre-tts; tiny-voca, M. Nazeem, Apache-2.0) · Ses çalışma zamanı: ONNX Runtime Web (MIT)" }) : "")) },
  };
}
// Yenilikler (taslak A): madde = {metin, simge, ton}; simgesi sette yoksa "bilgi" (ham ad/boş karo çıkmaz).
const gunAd = (t) => new Date(t + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
const yenilikListe = (ms) => `<ul class="yl">${ms.map((m) => `<li><span class="karo t-${e(m.ton)}">${g(G[m.simge] ? m.simge : "bilgi")}</span><span>${e(m.metin)}</span></li>`).join("")}</ul>`;
/** Açılan alt sayfanın içi: tarih rozeti, başlık, sürüm başlığı, maddeler (Tamam düğmesi index.html'de). */
export const yenilikAcilis = (y) => `<span class="rozet">${gunAd(y.tarih)}</span><h2 id="yenilikBas">Yenilikler</h2><p class="ab">${e(y.baslik)}</p>${yenilikListe(y.maddeler)}`;
/** Tüm geçmiş (yenilikler.json, en yeni üstte): rota çizgisi; aynı gün tek tarih. Geri: Hakkında'ya. */
export function yenilikSayfasi(liste) {
  const gunler = []; for (const y of liste) { const s = gunler.at(-1); s && s.t === y.tarih ? s.y.push(y) : gunler.push({ t: y.tarih, y: [y] }); }
  return ust("Yenilikler", 1).replace("data-geri", 'data-git="hakkinda"') + `<ol class="rota">${gunler.map((d, i) => d.y.map((y, j) =>
    `<li class="durak${i + j ? "" : " ilk"}${j ? " devam" : ""}"><span class="im">${i + j ? "" : g("git")}</span>${j ? "" : `<h2 class="gun">${gunAd(d.t)}${i ? "" : '<span class="rozet">Son</span>'}</h2>`}<div class="kart"><h3>${e(y.baslik)}</h3>${yenilikListe(y.maddeler)}</div></li>`).join("")).join("")}</ol>`;
}
export function ayarlarHtml(a, alt, b) {
  if (alt === "yenilikler") return yenilikSayfasi(b.yenilikler ?? []);
  const gr = ayarGruplari(a, b);
  if (alt && gr[alt]) { const x = gr[alt]; return ust(x.ad, 1) + (x.ac ? `<p class="alt-bas">${x.ac}</p>` : "") + x.ic(); }
  const toplam = Object.values(gr).reduce((s, x) => s + x.sayi, 0);
  const hizli = grup("Hızlı", blok("Sesli yönlendirme", seg("ses", ["Açık", ["Yalnız uyarı", "Uyarı"], "Kapalı"], SES.indexOf(a.ses), "Sesli yönlendirme kısayol")) + blok("Harita teması", seg("tema", ["Otomatik", "Açık", "Koyu"], TEMALAR.indexOf(a.tema), "Tema kısayol")));
  const liste = grup("Tüm ayarlar", Object.entries(gr).map(([k, v]) => satir({ bas: v.ad, alt: v.oz, g: v.g, buton: 1, son: ok, da: `data-git="${k}"` })).join(""));
  return ust("Ayarlar") + `<p class="alt-bas"><span class="sayi">${toplam}</span> seçenek · ${Object.keys(gr).length} grup</p>` + hizli + liste + not("Hesap yok · ayarlar yalnız bu telefonda");
}
