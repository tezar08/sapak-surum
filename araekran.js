// Tam ekran arama (taslak B tur 2 + MİMAR 6 madde): hızlı erişim, kategori çipleri, konumlu sonuçlar, kategori haritası.
// Saklanan yalnız kullanıcının SEÇTİĞİ yer (Ev/İş/son/kayıtlı); sorgu metni ve arama yanıtı yalnız bellekte.
import { mesafe } from "./geo.js";
import { e, sekmeSimge, yerKaro, adresKisa } from "./sayfalar.js";
import { goreceTarih, geriKoy } from "./depo.js";
import { isparkCoz, otoparkBirlestir, bosMetni } from "./yolda.js";
import { DIZIN } from "./ayar.js";
import { siradakiler } from "./akilli.js";
import { Dizin, benimAra, karistir, turTahmin, uzakSirala, yeter } from "./dizin.js";
import { KATEGORILER, katBul, yerleriCoz, konumaGore, kmYaz, vurgula, AILE, YARICAP, sonrakiYaricap, daire, daireSinir, koordinatCoz } from "./ara.js";

const GL = {
  kayitli: '<path d="M6.5 3.5h11v17L12 16.5l-5.5 4z"/>', ara: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/>',
  temizle: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>', sil: '<path d="M7 7l10 10M17 7 7 17"/>',
  baglantiyok: '<path d="M3.5 9.5a12.5 12.5 0 0 1 17 0" stroke-dasharray="4.5 3.5"/><path d="M7 13a7.5 7.5 0 0 1 10 0"/><circle cx="12" cy="17.5" r="1.3"/><path d="M5 4.5l14 15"/>',
  tarif: '<path d="M12 2.8 21.2 12 12 21.2 2.8 12Z"/><path d="M9 14.5v-2.2a1.5 1.5 0 0 1 1.5-1.5h4.3M13 8.8l2 2-2 2"/>',
};
const ic = (n) => GL[n] ?? sekmeSimge(n);
const gl = (n) => `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true">${ic(n)}</svg>`;
const karo = (n) => `<span class="karo">${gl(n)}</span>`;
const kd = (id, aile, cls = "") => `<span class="kat ${cls}" data-aile="${aile}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#k-${id}"/></svg></span>`;
// MİMAR: yön oku uyarı üçgeni gibi görünmesin → DOLU navigasyon oku (doğal yönü kuzeydoğu, -45° düzeltme)
const yonOk = (y) => `<span class="yon-ok">${y == null ? "" : `<svg class="gl dolu" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${y - 45}deg)"><path d="M20 4 3.5 11l7.2 2.3L13 20.5z"/></svg>`}</span>`;
const iskelet = () => '<div class="iskl" aria-hidden="true"><span class="k"></span><span class="c"><i></i><i></i></span></div>'.repeat(3);
const sayi = (n) => `<span class="sayi">${n}</span>`;
const alt = (x) => [x.m != null ? kmYaz(x.m) : "", x.kap != null ? bosMetni(x) : "", x.adres].filter(Boolean).join(" · ");
const SES = { sprite: null };

export function aramaKur(dep) {
  const { $, harita, maplibregl } = dep, yerler = dep.yerler;
  const main = $("sayfa-ara"), bellek = new Map(); // oturum belleği: sayfa kapanınca gider
  const d = { acik: false, kip: "ana", q: "", konum: null, durum: null, liste: [], kat: null, sec: -1, yaricap: YARICAP[0], evEkle: null, secince: null, dis: false, kota: false, no: 0, silinen: null, benim: [], yerel: [], tur: null, yetti: false, genis: false, dokundu: false };
  let cemberDaire = null, zaman = null, iskZ = null, geriZ = null, isaretler = [];

  main.innerHTML = `<header class="ara-ust"><button class="sd" data-geri aria-label="Geri">${gl("geri")}</button><div id="alan" class="alan"><span id="alanSimge">${gl("ara")}</span><input id="girdi" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="Nereye" placeholder="Nereye?"><button class="tem" data-alan-temizle aria-label="Temizle" hidden>${gl("temizle")}</button></div></header>
    <div class="kaydir" id="araIcerik"></div><section class="yaprak" id="yaprak" aria-label="Sonuç listesi" hidden></section>
    <div class="geri-al" id="geriAl" role="status" hidden><span class="m"></span><button class="tmz" data-geri-al><svg class="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 4 9l5 5"/><path d="M4.500 9H14a5.500 5.500 0 0 1 0 11H9"/></svg>Geri al</button></div>`;
  const girdi = $("girdi"), icerik = $("araIcerik"), yaprak = $("yaprak");
  if (!SES.sprite) SES.sprite = fetch("simge/kategori.svg").then((r) => r.text()).then((t) => document.body.insertAdjacentHTML("afterbegin", t.replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0" aria-hidden="true">'))).catch(() => {});

  // Yer dizini: harita açılınca arkada, küçük parçalarla yüklenir; hazır olduğunda açık arama kendini tazeler. Yoksa arama yalnız internetle sürer.
  let dizin = null, dizinP = null;
  const hazirla = () => (dizinP ??= fetch(DIZIN).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then((t) => new Dizin().yukle(t, () => new Promise((ok) => setTimeout(ok)))).then((x) => { dizin = x; if (d.acik && d.kip === "ana" && d.q.trim() && !d.dokundu) { yerelAra(); ciz(); } }).catch(() => { dizinP = null; }));
  /** Kullanıcının kendi yerleri arama satırı biçiminde. */
  const benimYerler = () => [yerler.ev && { ...yerler.ev, adr: yerler.ev.ad, ad: "Ev", kat: "konut", onem: 95 }, yerler.is && { ...yerler.is, adr: yerler.is.ad, ad: "İş", kat: "resmi", onem: 95 },
    ...(yerler.kayit ?? []).map((y) => ({ ...y, kat: y.simge ?? "yildiz", etiket: "Favori", onem: 90 })), ...yerler.son.map((y) => ({ ...y, kat: "yer", etiket: "Son gidilen", onem: 70 }))].filter(Boolean)
    .map((y) => ({ ...y, aile: AILE[y.kat] ?? "yer", adres: y.etiket ?? adresKisa(y.adr), benim: true }));

  const merkez = () => d.konum ?? [harita.getCenter().lat, harita.getCenter().lng];
  const kayitYer = (y) => ({ ...y, ...konumaGore(d.konum, y.lat, y.lon) });
  const hataTur = (err) => (err.durum === 429 ? "kota" : navigator.onLine === false ? "cevrim" : "ag");

  // ---- parçalar ----
  const sSatir = (x, i, { q = "", hap = false, secili = false, nitelik }) => `<div class="satir ara-sat ${hap ? "ilk" : ""} ${secili ? "secili" : ""}" data-aile="${x.aile}"><button class="sec" ${nitelik} aria-label="${e(x.ad)}, ${e(alt(x))}">${x.kat === "yer" && x.benim ? karo("son") : kd(x.kat, x.aile, x.benim ? "yerim" : "")}<span class="metin"><span class="bas">${vurgula(x.ad, q)}</span><span class="alt kes">${e(alt(x))}</span></span>${yonOk(x.yon)}</button>${hap ? `<button class="hap dug-1" data-yol="${i}">${gl("tarif")}<span>Yol tarifi</span></button>` : ""}</div>`;
  const sub = (b, t, id = "") => `<div class="ak-bas"${id ? ` id="${id}"` : ""}><h2 class="grup">${b}</h2>${t ? `<button class="tmz" ${t}>Temizle</button>` : ""}</div>`;
  const durumKart = (g, bas, a, dug, nitelik = "") => `<div class="kart durum" role="status"><div class="ic">${karo(g)}<span class="metin"><span class="bas">${bas}</span><span class="alt">${a}</span></span></div>${dug ? `<button class="dug dug-1" ${nitelik}>${dug}</button>` : ""}</div>`;
  const satirSon = (x, i) => `<div class="satir ara-sat"><button class="sec" data-son="${i}" aria-label="${e(x.ad)}">${karo("son")}<span class="metin"><span class="bas">${e(x.ad)}</span><span class="alt">${goreceTarih(x.t, new Date())}</span></span></button><button class="sd duz sil" data-sil="${i}" aria-label="${e(x.ad)} aramasını sil">${gl("sil")}</button></div>`;
  const satirKay = (x, i) => { const k = kayitYer(x); return `<div class="satir ara-sat"><button class="sec" data-kayit="${i}" aria-label="${e(x.ad)}">${yerKaro(x)}<span class="metin"><span class="bas">${e(x.ad)}</span><span class="alt">${k.m != null ? kmYaz(k.m) + " · " : ""}Favori</span></span>${yonOk(k.yon)}</button></div>`; };
  const satirTah = (x, i) => { const k = kayitYer(x); return `<div class="satir ara-sat"><button class="sec" data-tah="${i}" aria-label="${e(x.ad)}">${karo("rota")}<span class="metin"><span class="bas">${e(x.ad)}</span><span class="alt">${k.m != null ? kmYaz(k.m) + " · " : ""}Daha önce gittin</span></span>${yonOk(k.yon)}</button></div>`; };
  const hc = (n, ad, nitelik, d2, ekle) => `<button class="hc ${ekle ? "ekle" : ""}" ${nitelik}>${gl(n)}<span>${ad}</span>${d2 != null ? `<span class="d sayi">${d2}</span>` : ""}</button>`;
  const hizli = () => { const kay = yerler.kayit ?? [], mes = (y) => (y && d.konum ? kmYaz(kayitYer(y).m) : null);
    return `<div class="cipler">${hc("ev", yerler.ev ? "Ev" : "Ev ekle", 'data-hizli="ev" id="ilk-hizli"', mes(yerler.ev), !yerler.ev)}${hc("is", yerler.is ? "İş" : "İş ekle", 'data-hizli="is"', mes(yerler.is), !yerler.is)}${kay.length ? hc("kayitli", "Favoriler", 'data-hizli="kayit"', kay.length) : ""}</div>`; };
  const katSerit = () => `<div class="kseridi" id="kat-cip" aria-label="Yakındakiler">${KATEGORILER.map((k) => `<button class="kc" data-kat="${k.id}">${kd(k.id, k.aile)}<span>${k.ad}</span></button>`).join("")}</div>`;

  // ---- ana ekran ----
  function ciz() {
    main.classList.toggle("harita", d.kip === "kat"); inertGuncelle();
    girdi.placeholder = d.evEkle ? `${d.evEkle === "ev" ? "Ev" : "İş"} adresini ara` : d.secince ? d.ipucu : "Nereye?";
    $("alanSimge").innerHTML = d.kip === "kat" ? kd(d.kat, katBul(d.kat).aile) : gl("ara");
    main.querySelector("[data-alan-temizle]").hidden = !girdi.value;
    yaprak.hidden = d.kip !== "kat";
    if (d.kip === "kat") { yaprakCiz(); return; }
    const sonlar = yerler.son, kay = yerler.kayit ?? [], yazili = d.q.trim().length > 0, tah = d.tah = d.evEkle ? [] : siradakiler(dep.gecmis(), Date.now(), d.konum), tahminde = (x) => tah.some((y) => mesafe([y.lat, y.lon], [x.lat, x.lon]) < 150), kalan = sonlar.map((x, i) => (tahminde(x) ? "" : satirSon(x, i))).join("");
    const benim = d.evEkle ? "" : hizli(), akis = (i) => `<div class="kart akis">${i}</div>`;
    let h = "";
    if (d.evEkle && !yazili) h = akis(sub("Son aramalardan seç") + (sonlar.length ? sonlar.map(satirSon).join("") : '<div class="satir ara-sat"><span class="metin"><span class="alt">Henüz seçilmiş yer yok</span></span></div>'));
    else if (yazili) {
      const tur = d.tur && !d.evEkle && !d.secince ? `<div class="satir ara-sat" data-aile="${d.tur.aile}"><button class="sec" data-kat="${d.tur.id}">${kd(d.tur.id, d.tur.aile)}<span class="metin"><span class="bas">Yakındaki ${d.tur.ad === "ATM" ? "ATM" : d.tur.ad.toLocaleLowerCase("tr-TR")}</span><span class="alt">Haritada göster</span></span></button></div>` : "";
      if (d.durum === "yukle") h = akis(tur + sub("Sonuçlar") + iskelet());
      else if (tur && d.durum !== "sonuc") h = akis(tur);
      else if (d.durum === "yok") h = durumKart("ara", "Sonuç yok", "Yazımı denetle ya da semt adı ekle");
      else if (d.durum === "ag") h = durumKart("baglantiyok", "Bağlantı yok", "Arama için internet gerekir", "Tekrar dene", "data-tekrar");
      else if (d.durum === "cevrim") h = durumKart("baglantiyok", "Çevrimdışı", "Kayıtlı yerlerin yine açık");
      else if (d.durum === "kota") h = durumKart("ara", "Arama bugün dolu", "Yarın yeniden açılır");
      else if (d.durum === "sonuc") h = akis(tur + d.liste.map((x, i) => sSatir(x, i, { q: d.q, nitelik: `data-snc="${i}"` })).join("") + (d.genis && d.q.trim().length > 2 ? `<div class="satir ara-sat"><button class="sec" data-genis>${karo("ara")}<span class="metin"><span class="bas">İnternette ara</span><span class="alt">Kapı numarası da yazabilirsin</span></span></button></div>` : ""));
      else h = akis(`<div class="satir ara-sat"><span class="metin"><span class="alt">Yazmaya devam et</span></span></div>`);
    } else {
      let ust = "";
      if (navigator.onLine === false) ust += `<div class="satir ara-sat">${karo("baglantiyok")}<span class="metin"><span class="bas b7">Çevrimdışı</span><span class="alt">Kayıtlı yerlerin yine açık</span></span></div>`;
      if (d.kota) ust += `<div class="satir ara-sat">${karo("ara")}<span class="metin"><span class="bas b7">Arama bugün dolu</span><span class="alt">Yarın yeniden açılır</span></span></div>`;
      if (!sonlar.length && !kay.length && !tah.length) h = benim + katSerit() + akis(ust + sub("Son aramalar") + '<div class="satir ara-sat"><span class="metin"><span class="bas">Henüz arama yok</span><span class="alt">Bir yer ara ya da kategori seç</span></span></div>');
      else h = benim + (tah.length ? akis(sub("Şimdi nereye?") + tah.map(satirTah).join("")) : "") + katSerit() + akis(ust + (kalan ? sub("Son aramalar", "data-temizle-son") + kalan : "") + (kay.length ? sub("Favoriler", "", "kay-grup") + kay.map(satirKay).join("") : ""));
    }
    icerik.innerHTML = h;
    icerik.classList.toggle("geri-var", !$("geriAl").hidden);
  }

  // ---- kategori haritası ----
  function isaretTemizle() { cemberDaire = null; isaretler.forEach((m) => m.marker.remove()); isaretler = []; harita.getSource("ara-cember")?.setData({ type: "FeatureCollection", features: [] }); }
  function yaprakCiz() {
    const kt = katBul(d.kat), konum = !!d.konum;
    let bas, govde = "";
    const bilgi = (g, b, a, dug, nit) => `<div class="y-durum" role="status"><div class="ic">${kd(kt.id, kt.aile)}<span class="metin"><span class="bas">${b}</span><span class="alt">${a}</span></span></div>${dug}</div>`;
    if (d.durum === "yukle") { bas = `<div class="y-bas"><h2>${kt.ad}</h2><span class="alt">aranıyor…</span></div>`; govde = `<div class="y-liste">${iskelet()}</div>`; }
    else if (d.durum === "yok") {
      const sn = sonrakiYaricap(d.yaricap), km = kmYaz(d.yaricap);
      bas = `<div class="y-bas"><h2>${kt.ad}</h2><span class="alt">${km} içinde</span></div>`;
      govde = bilgi("", `Yakında ${kt.ad.toLocaleLowerCase("tr-TR")} yok`, `${km} içinde sonuç bulunamadı`, `${sn ? `<button class="dug dug-1" data-genislet>${kmYaz(sn)}'ye genişlet</button>` : ""}<button class="tmz" data-kayitlara>Kayıtlı yerlerime bak</button>`);
    } else if (["ag", "cevrim", "kota"].includes(d.durum)) {
      bas = `<div class="y-bas"><h2>${kt.ad}</h2></div>`;
      govde = d.durum === "kota" ? bilgi("", "Arama bugün dolu", "Yarın yeniden açılır", "") : bilgi("", d.durum === "cevrim" ? "Çevrimdışı" : "Bağlantı yok", d.durum === "cevrim" ? "Yakındakiler için internet gerekir" : "Yakındakiler için internet gerekir", '<button class="dug dug-1" data-tekrar>Tekrar dene</button>');
    } else {
      bas = `<div class="y-bas"><h2>${kt.ad}</h2><span class="alt">${konum ? `${sayi(d.liste.length)} yer · en yakın önce` : "haritanın ortasına göre"}</span></div>`;
      if (!konum) govde = bilgi("", "Konum izni kapalı", "En yakını sıralamak için konumunu aç", '<button class="dug dug-1" data-izin>Konuma izin ver</button>');
      govde += `<div class="y-liste">${d.liste.map((x, i) => sSatir(x, i, { hap: i === d.sec, secili: i === d.sec, nitelik: `data-kr="${i}"` })).join("")}</div>`;
    }
    yaprak.innerHTML = `<div class="tutamak"></div>${bas}${govde}`;
  }
  function haritaYerles() {
    isaretTemizle();
    const kt = katBul(d.kat), W = main.clientWidth, H = main.clientHeight;
    const pad = { top: main.querySelector("header").offsetHeight + 24, bottom: yaprak.offsetHeight + 24, left: 40, right: 40 };
    if (d.konum) dep.puck(d.konum);
    const b = new maplibregl.LngLatBounds();
    if (d.durum === "yok") { // MİMAR 1: harita gerçek yarıçapa sığar, kesikli çember aynı yarıçapta
      const m = merkez(); cemberDaire = daire(m[0], m[1], d.yaricap); harita.getSource("ara-cember")?.setData(cemberDaire);
      const [[w, s], [ea, n]] = daireSinir(m[0], m[1], d.yaricap); b.extend([w, s]).extend([ea, n]);
      harita.fitBounds(b, { padding: pad, duration: 500, maxZoom: 17 }); return;
    }
    if (d.durum !== "sonuc") return;
    if (d.konum) b.extend([d.konum[1], d.konum[0]]);
    d.liste.slice(0, 10).forEach((x, i) => {
      const el = document.createElement("div"); el.className = "pin";
      el.innerHTML = `<button class="igne-k" data-aile="${x.aile}" aria-label="${e(x.ad)}">${kd(x.kat, x.aile, "igne")}</button>`;
      el.onclick = () => sec(i);
      isaretler.push({ marker: new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -2] }).setLngLat([x.lon, x.lat]).addTo(harita), el, i }); b.extend([x.lon, x.lat]);
    });
    pinGuncelle();
    harita.fitBounds(b, { padding: pad, duration: 500, maxZoom: 16 });
  }
  function pinGuncelle() {
    isaretler.forEach(({ el, i }) => { const s = i === d.sec, x = d.liste[i], k = el.firstChild; k.classList.toggle("sec", s); el.style.zIndex = s ? "2" : "1";
      k.querySelector(".etk")?.remove(); k.querySelector(".halka")?.remove();
      if (s) { k.insertAdjacentHTML("afterbegin", '<span class="halka"></span>'); k.insertAdjacentHTML("beforeend", `<span class="etk">${e(x.ad.replace("İSPARK ", ""))}</span>`); } });
  }
  function sec(i) { d.sec = i; const y = yaprak.querySelector(".y-liste"), k = y?.scrollTop; yaprakCiz(); const l = yaprak.querySelector(".y-liste"); if (l) { l.scrollTop = k; l.querySelector(".secili")?.scrollIntoView({ block: "nearest" }); } pinGuncelle(); }

  async function katYukle(id, yaricap = YARICAP[0]) {
    $("geriAl").hidden = true; d.silinen = null; clearTimeout(geriZ); // kategori haritası açılınca eski "silindi · Geri al" çubuğu kalkar
    const no = ++d.no, kt = katBul(id); d.kip = "kat"; d.kat = id; d.yaricap = yaricap; d.durum = "yukle"; d.liste = []; d.sec = -1;
    girdi.value = kt.ad; icerik.innerHTML = ""; ciz(); isaretTemizle();
    if (!d.konum && d.konumP) { await Promise.race([d.konumP, new Promise((r) => setTimeout(r, 4000))]); if (no !== d.no) return; } // konum yoldaysa beklenir: "izin kapalı" denip harita ortasında aranmaz
    const m = merkez(), anahtar = `${id}|${yaricap}|${m[0].toFixed(3)},${m[1].toFixed(3)}`;
    try {
      let ham = bellek.get(anahtar);
      const isp = id === "otopark" ? dep.ispark() : null; // boş yer sayısı tazedir: bellekte tutulmaz
      if (!ham) { ham = await dep.aracGet("/yakin", { categorySet: kt.tt.join(","), lat: m[0].toFixed(4), lon: m[1].toFixed(4), radius: yaricap, limit: 15 }); bellek.set(anahtar, ham); }
      const doldur = (l) => { const sec = d.liste[d.sec]?.ad, park = isparkCoz(l).map((x) => ({ ...x, ...konumaGore(m, x.lat, x.lon) })).filter((x) => x.m <= yaricap).sort((a, b) => a.m - b.m).slice(0, 15).map((x) => (d.konum ? x : { ...x, m: null, yon: null }));
        d.liste = yerleriCoz(ham, d.konum); if (park.length) { d.liste = otoparkBirlestir(d.liste, park); if (d.konum) d.liste.sort((a, b) => a.m - b.m); }
        d.liste = d.liste.map((x) => ({ ...x, kat: id, aile: kt.aile })); d.durum = d.liste.length ? "sonuc" : "yok"; d.sec = d.liste.length && d.konum ? Math.max(0, d.liste.findIndex((x) => x.kap == null || x.bos > 0)) : -1; /* dolu ya da kapalı otopark önerilmez */ d.kota = false;
        const e0 = d.liste.findIndex((x) => x.ad === sec); if (e0 >= 0) d.sec = e0; };
      const hemen = isp && await Promise.race([isp, new Promise((r) => setTimeout(r, 1200))]); if (no !== d.no) return; // İBB yavaşsa liste beklemez, doluluk sonradan eklenir
      let dokundu = false; main.addEventListener("pointerdown", () => { dokundu = true; }, { once: true, capture: true }); // dokunulan liste yer değiştirmez
      doldur(hemen); if (isp && !hemen) isp.then((l) => { if (!dokundu && no === d.no && d.kip === "kat" && l.length) { doldur(l); ciz(); haritaYerles(); } });
    } catch (err) { if (no !== d.no) return; d.durum = hataTur(err); d.kota = d.durum === "kota"; }
    ciz(); haritaYerles();
  }
  function katKapat() { ++d.no; isaretTemizle(); d.kip = "ana"; d.kat = null; d.durum = null; d.liste = []; girdi.value = ""; d.q = ""; ciz(); }

  // ---- yazarak arama ----
  /** İlk harften başlayarak telefondan: kendi yerlerin, sonra dizin. İnternet beklenmez. */
  function yerelAra() {
    const q = d.q.trim(), k = d.konum; d.tur = turTahmin(q); d.benim = benimAra(q, benimYerler(), k); const yer = dizin?.ara(q, k, 10) ?? [];
    d.yerel = yer.filter((x) => !d.benim.some((y) => mesafe([y.lat, y.lon], [x.lat, x.lon]) < 60)); d.yetti = yeter(q, d.yerel); listele([]); d.genis = d.yetti || (q.length === 3 && d.liste.length > 0);
  }
  /** Satırlar: kendi yerlerin üstte; ekrana dokunulduysa internetten gelen sona eklenir ki satır parmağın altından kaymasın. */
  function listele(uzak) { const l = d.dokundu ? [...d.yerel, ...uzak].slice(0, 14) : karistir(d.yerel, uzak); d.liste = [...d.benim, ...l].map((x) => ({ ...x, yon: konumaGore(d.konum, x.lat, x.lon).yon })); d.durum = d.liste.length ? "sonuc" : null; }
  async function yaz(q) {
    const no = ++d.no, k = d.konum ? [d.konum[0], d.konum[1]] : null, m = merkez(), anahtar = `${q.toLocaleLowerCase("tr-TR")}|${m[0].toFixed(2)},${m[1].toFixed(2)}`;
    clearTimeout(iskZ); iskZ = setTimeout(() => { if (no === d.no && !d.liste.length) { d.durum = "yukle"; ciz(); } }, 150);
    try {
      let ham = bellek.get(anahtar);
      if (!ham) { ham = await dep.aracGet("/search", { q, lat: m[0].toFixed(4), lon: m[1].toFixed(4), radius: 50000, limit: 20 }); bellek.set(anahtar, ham); }
      if (no !== d.no) return;
      listele(uzakSirala(q, yerleriCoz(ham, k), [...d.benim, ...d.yerel])); d.genis = false; d.kota = false; if (!d.liste.length) d.durum = "yok";
    } catch (err) { if (no !== d.no) return; const h = hataTur(err); d.kota = h === "kota"; d.genis = !d.kota; if (!d.liste.length) d.durum = h; } // telefondaki sonuçlar varken hata kartı çıkmaz
    clearTimeout(iskZ); ciz();
  }
  girdi.oninput = (ev) => {
    if (ev?.inputType === "insertFromPaste" || girdi.value.includes("://")) { const k = koordinatCoz(girdi.value); if (k) { clearTimeout(zaman); ++d.no; d.kip = "ana"; return git({ ad: "Gönderilen konum", ...k }); } } // yapıştırılan koordinat ya da harita bağlantısı
    if (d.kip === "kat") { ++d.no; isaretTemizle(); d.kip = "ana"; d.kat = null; }
    clearTimeout(zaman); clearTimeout(iskZ); ++d.no; d.q = girdi.value; d.durum = null; d.liste = []; d.dokundu = false; icerik.scrollTop = 0;
    if (!d.q.trim()) return ciz();
    yerelAra(); if (d.q.trim().length > 2 && !d.yetti && !d.genis) { if (!d.liste.length) d.durum = "yukle"; zaman = setTimeout(() => yaz(d.q.trim()), d.liste.length ? 900 : 450); } else if (!d.liste.length && dizin) d.durum = d.tur ? null : "az"; // arama kotası dar: internete yalnız dizin yetmeyince, yazma durunca
    ciz();
  };
  girdi.onfocus = () => { main.classList.add("klavye-acik"); if (d.kip === "kat") girdi.select(); };
  girdi.onkeydown = (ev) => { if (ev.key !== "Enter") return; girdi.blur(); if (d.kip === "ana" && d.q.trim().length > 2 && !d.yetti) { clearTimeout(zaman); yaz(d.q.trim()); } };
  icerik.addEventListener("pointerdown", () => { d.dokundu = true; });
  girdi.onblur = () => main.classList.remove("klavye-acik");

  // ---- seçim: yalnız seçilen yer saklanır ----
  // dıştan açılan (Yerler/Profil/çip) Ev/İş seçince kaydedip geri döner (if (d.dis) kapat)
  const git = (y) => { if (d.evEkle) { yerler[d.evEkle] = { ad: y.ad, lat: y.lat, lon: y.lon }; dep.sakla(d.evEkle); d.evEkle = null; girdi.value = ""; d.q = ""; d.durum = null; if (d.dis) return kapat(); ciz(); return; } const s = d.secince ?? dep.yerSec; kapat(); s({ ad: y.ad, lat: y.lat, lon: y.lon }); };
  function silGeriAl(yer, i, mesaj) {
    d.silinen = { yer, i }; const g = $("geriAl"); g.hidden = false; g.querySelector(".m").textContent = mesaj; clearTimeout(geriZ);
    geriZ = setTimeout(() => { g.hidden = true; d.silinen = null; ciz(); }, 5000);
  }
  main.addEventListener("click", (ev) => {
    const t = ev.target, c = (s) => t.closest(s); let h;
    if (c("[data-geri]")) return d.kip === "kat" ? katKapat() : d.evEkle && !d.dis ? (d.evEkle = null, girdi.value = "", d.q = "", ciz()) : kapat();
    if (c("[data-alan-temizle]")) { if (d.kip === "kat") return katKapat(); girdi.value = ""; d.q = ""; d.durum = null; ++d.no; ciz(); return girdi.focus(); }
    if ((h = c("[data-hizli]"))) { const k = h.dataset.hizli; if (k === "kayit") return $("kay-grup")?.scrollIntoView({ block: "start" }); if (yerler[k]) return git(yerler[k]); d.evEkle = k; girdi.value = ""; d.q = ""; ciz(); return girdi.focus(); }
    if ((h = c("[data-kat]"))) return katYukle(h.dataset.kat);
    if ((h = c("[data-son]"))) return git(yerler.son[Number(h.dataset.son)]);
    if ((h = c("[data-kayit]"))) return git(yerler.kayit[Number(h.dataset.kayit)]);
    if ((h = c("[data-tah]"))) return git(d.tah[Number(h.dataset.tah)]); // ekranda görünen satır: konum sonradan gelince sıra değişebilir
    if (c("[data-genis]")) { d.genis = false; return yaz(d.q.trim()); }
    if ((h = c("[data-snc]"))) return git(d.liste[Number(h.dataset.snc)]);
    if ((h = c("[data-yol]"))) { const y = d.liste[Number(h.dataset.yol)]; if (d.evEkle || d.secince) return git(y); kapat(); return dep.yolTarifi({ ad: y.ad, lat: y.lat, lon: y.lon }); }
    if ((h = c("[data-kr]"))) return sec(Number(h.dataset.kr));
    if ((h = c("[data-sil]"))) { const i = Number(h.dataset.sil), y = yerler.son[i]; yerler.son = yerler.son.filter((_, j) => j !== i); dep.sakla("son"); silGeriAl([y], i, `“${y.ad}” silindi`); return ciz(); }
    if (c("[data-temizle-son]")) { const hepsi = yerler.son; yerler.son = []; dep.sakla("son"); silGeriAl(hepsi, 0, "Son aramalar temizlendi"); return ciz(); }
    if (c("[data-geri-al]")) { if (d.silinen) { yerler.son = geriKoy(yerler.son, d.silinen.yer, d.silinen.i); dep.sakla("son"); } $("geriAl").hidden = true; d.silinen = null; clearTimeout(geriZ); return ciz(); }
    if (c("[data-tekrar]")) { if (d.kip === "kat") return katYukle(d.kat, d.yaricap); bellek.delete(`${d.q.trim().toLocaleLowerCase("tr-TR")}|${merkez()[0].toFixed(2)},${merkez()[1].toFixed(2)}`); return yaz(d.q.trim()); }
    if (c("[data-genislet]")) return katYukle(d.kat, sonrakiYaricap(d.yaricap));
    if (c("[data-kayitlara]")) { katKapat(); return $("kay-grup")?.scrollIntoView({ block: "start" }); }
    if (c("[data-izin]")) return dep.konumAl().then((k) => { d.konum = k; return katYukle(d.kat, d.yaricap); }).catch(() => {});
  });

  // Modal: arkadaki kontroller inert (odak/okuyucu/dokunma). Kategori haritasında #harita canlı kalır (iğne seçilir, harita kaydırılır).
  let inertlenen = [];
  function inertGuncelle() {
    for (const el of inertlenen) el.inert = false;
    inertlenen = d.acik ? [...document.body.children].filter((el) => el !== main && el.tagName !== "SCRIPT" && el.tagName !== "svg" && !el.inert && !(d.kip === "kat" && el.id === "harita")) : [];
    for (const el of inertlenen) el.inert = true;
  }
  function kapat() { ++d.no; clearTimeout(zaman); isaretTemizle(); d.acik = false; main.hidden = true; main.classList.remove("harita"); inertGuncelle(); dep.ekranYenile(); }
  function ac(evEkle = null, dis = false, secince = null, ipucu = "Ara durak ara") {
    Object.assign(d, { acik: true, kip: "ana", q: "", durum: null, liste: [], kat: null, evEkle, secince, ipucu, dis: !!evEkle && dis, konum: null }); girdi.value = ""; $("geriAl").hidden = true;
    main.hidden = false; inertGuncelle(); dep.ekranYenile(); ciz(); girdi.focus(); hazirla(); // dokunuş işleyicisi içinde: iOS klavyeyi yalnız böyle açar
    d.konumP = dep.konumSessiz().then((k) => { if (d.acik && k) { d.konum = k; if (d.kip === "ana" && !d.dokundu) { if (d.q.trim() && d.durum === "sonuc" && d.yerel.length === d.liste.length - d.benim.length) yerelAra(); if (!d.q.trim() || d.durum === "sonuc") ciz(); } } });
  }
  /** Test kancası: çember halkası görünür alanda mı, ekrandaki çapı kaç px (yalnız konum içermeyen sayılar). */
  const cember = () => { if (!cemberDaire) return null; const r = cemberDaire.geometry.coordinates[0], b = harita.getBounds(), x = r.map(([lo, la]) => harita.project([lo, la]).x);
    return { sigdi: r.every(([lo, la]) => b.contains([lo, la])) && Math.min(...x) >= 0 && Math.max(...x) <= innerWidth, capPx: Math.round(Math.max(...x) - Math.min(...x)) }; };
  return { get acik() { return d.acik; }, /** kategori haritası: harita açıkta, sayfa hareketleri kapalı */ get haritada() { return d.kip === "kat"; }, get dizin() { return dizin?.n ?? 0; }, yakin: (la, lo) => dizin?.yakin(la, lo) ?? null, hazirla, ac, kapat, cember };
}
