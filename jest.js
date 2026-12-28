// Hareket motoru: yön kilitli sürükleme, kenardan geri, satırı kaydırıp silme, aşağı çekip kapatma, yana geçiş, geri tuşu. Bağımlılık yok.
// Sayılar: 10 px yön eşiği, 24 px kenar, 500 px/sn savurma. Her hareketin görünen bir düğme karşılığı vardır; hareket yalnız kestirmedir.
export const ESIK = 10, KENAR = 24, SAVUR = 500;
const azalt = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
/** Son 80 ms'nin hızı (px/sn); parmak durup kalktıysa 0. */
export function hiz(ornek, t) { let s = ornek.filter((o) => t - o.t <= 80); if (s.length < 2 && t - ornek.at(-1)?.t <= 80) s = ornek.slice(-2); /* takılan telefonda örnek seyrek gelir */ return s.length < 2 || s.at(-1).t - s[0].t < 8 ? 0 : ((s.at(-1).d - s[0].d) / (s.at(-1).t - s[0].t)) * 1000; }
/** Bırakınca gidilsin mi: yolun yarısı ya da o yöne savurma; ters savurma her zaman vazgeçirir. */
export const gecerMi = (d, v, boy) => (Math.abs(v) > SAVUR ? v > 0 && d > ESIK : d > boy / 2);
/** Satır bırakılınca: "sil" (yarıyı geçti ya da uzağa savruldu) · "acik" (düğme görünür kalır) · "kapali". d, v sola doğru pozitif. */
export const satirKarar = (d, v, en) => (d > en * 0.55 || (v > 1200 && d > en * 0.3) ? "sil" : v < -SAVUR ? "kapali" : d > 40 || (v > SAVUR && d > ESIK) ? "acik" : "kapali");

/** Yön kilitli sürükleme. eksen "x" | "y"; izin(e) → bağlam ya da null; cek(d, bağlam); birak(d, v, bağlam). d ilk eşikten sayılır. İkinci parmak hareketi iptal eder. */
export function surukle(el, { eksen, izin, cek, birak, iptal = (b) => birak(0, 0, b) }) {
  let j = null; const k = eksen === "x" ? "clientX" : "clientY", o = eksen === "x" ? "clientY" : "clientX";
  const yut = (e) => { if (!e.isTrusted) return; e.stopPropagation(); e.preventDefault(); }; // yalnız parmağın bıraktığı tık yutulur, kapatma düğmesine bizim bastığımız değil
  const bit = (e, tamam) => { const s = j; j = null; if (!s?.tuttu) return; addEventListener("click", yut, { capture: true, once: true }); setTimeout(() => removeEventListener("click", yut, { capture: true }), 60); tamam ? birak(e[k] - s.bas, hiz(s.ornek, e.timeStamp), s.b) : iptal(s.b); };
  el.addEventListener("pointerdown", (e) => { if (j) return bit(e, false); if (e.pointerType === "mouse" && e.button) return; const b = izin(e); if (b) j = { id: e.pointerId, x: e[k], y: e[o], b, tuttu: false, bas: 0, ornek: [] }; });
  el.addEventListener("pointermove", (e) => {
    if (!j || e.pointerId !== j.id) return; const d = e[k] - j.x, y = e[o] - j.y;
    if (!j.tuttu) { if (Math.hypot(d, y) < ESIK) return; if (Math.abs(y) >= Math.abs(d) || (j.b.yon && Math.sign(d) !== j.b.yon)) { j = null; return; } j.tuttu = true; j.bas = e[k]; try { el.setPointerCapture(e.pointerId); } catch { /* parmak kalkmış */ } j.b.basla?.(); }
    j.ornek.push({ t: e.timeStamp, d: e[k] }); if (j.ornek.length > 12) j.ornek.shift(); cek(e[k] - j.bas, j.b);
  });
  el.addEventListener("pointerup", (e) => { if (e.pointerId === j?.id) bit(e, true); }); el.addEventListener("pointercancel", (e) => { if (e.pointerId === j?.id) bit(e, false); });
  el.addEventListener("touchmove", (e) => { if (j?.tuttu) e.preventDefault(); }, { passive: false });
}
/** Öğeyi bulunduğu yerden hedefe sürer; hızlı bırakışta kısalır. */
export function sur(el, once, sonra, { v = 0, ms = 280, kes = null } = {}) {
  if (azalt() || !el.animate) return Promise.resolve();
  const m = /(-?[\d.]+)px/, yol = Math.abs((+(m.exec(sonra)?.[1] ?? 0)) - (+(m.exec(once)?.[1] ?? 0)));
  return el.animate([{ transform: once, ...(kes && { clipPath: kes[0] }) }, { transform: sonra, ...(kes && { clipPath: kes[1] }) }], { duration: Math.max(120, Math.min(ms, Math.abs(v) > 200 ? (yol / Math.abs(v)) * 1600 : ms)), easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }).finished.then((a) => a.cancel(), () => {});
}

/** Sayfanın o anki görüntüsü: alttaki sayfa değişirken üstünde kayar. Kimlikler silinir, dokunulmaz, okunmaz. */
export function kopya(sayfa) {
  const k = sayfa.cloneNode(true), ic = [...sayfa.querySelectorAll("*")], yeni = [...k.querySelectorAll("*")];
  k.classList.add("kopya"); k.removeAttribute("id"); k.inert = true; k.setAttribute("aria-hidden", "true");
  yeni.forEach((y, i) => { y.removeAttribute("id"); if (y.tagName === "CANVAS") y.getContext("2d")?.drawImage(ic[i], 0, 0); });
  sayfa.after(k); yeni.forEach((y, i) => { if (ic[i].scrollTop) y.scrollTop = ic[i].scrollTop; }); return k;
}

/** Sol kenardan geri. hedef(e) → { sayfa, geri(), al? }: al varsa (alt sayfa) altta önceki sayfa hemen görünür, vazgeçince al() çağrılır; yoksa sayfanın kendisi haritanın üstünden kayar. */
export function kenarGeri(kok, hedef) {
  surukle(kok, { eksen: "x",
    izin: (e) => { if (e.clientX > KENAR + kok.getBoundingClientRect().left) return null; const h = hedef(e); return h && { ...h, yon: 1, basla() { if (h.al) { this.k = kopya(h.sayfa); h.geri(); } this.el = this.k ?? h.sayfa; this.el.classList.add("kayan"); } }; },
    cek: (d, b) => { b.el.style.transform = `translate3d(${Math.max(0, d)}px,0,0)`; },
    async birak(d, v, b) {
      const w = innerWidth, git = gecerMi(d, v, w), once = `translate3d(${Math.max(0, d)}px,0,0)`; b.el.style.transform = "";
      await sur(b.el, once, git ? `translate3d(${w}px,0,0)` : "translate3d(0px,0,0)", { v }); b.el.classList.remove("kayan"); b.k?.remove(); if (git) { if (!b.al) b.geri(); } else b.al?.();
    } });
}
/** Satırı sola çek: kırmızı Sil çıkar; sonuna kadar çekince siler. sec: satır seçicisi, sil(satır). */
export function satirKaydir(kok, sec, sil) {
  // kes: satır kendi yerinin soluna taşmaz (çerçevenin üstüne binmez)
  const T = (d) => `translate3d(${-d}px,0,0)`, kes = (d) => `inset(0 ${-d}px 0 ${d}px)`, kay = (r, a, z, v = 0) => sur(r, T(a), T(z), { v, kes: [kes(a), kes(z)] });
  let acik = null; const kapat = (d = 88) => { const a = acik; acik = null; if (!a) return; a.style.transform = a.style.clipPath = ""; kay(a, d, 0).then(() => { if (acik !== a) a.querySelector(":scope>.kay-sil")?.remove(); }); };
  const yer = (r, d) => { r.style.transform = d ? T(d) : ""; r.style.clipPath = d ? kes(d) : ""; const s = r.querySelector(":scope>.kay-sil"); if (s) s.style.width = `${d}px`; };
  const bitir = async (r, d, v) => { acik = null; const w = r.offsetWidth; r.querySelector(":scope>.kay-sil").style.width = `${w}px`; await kay(r, d, w, v); r.style.visibility = "hidden"; sil(r); };
  surukle(kok, { eksen: "x",
    izin: (e) => { if (e.clientX <= KENAR) return null; const r = e.target.closest(sec); if (acik && acik !== r) kapat(); return r && { r, once: acik === r ? 88 : 0, yon: acik === r ? 0 : -1, basla() { if (!r.querySelector(":scope>.kay-sil")) { const s = document.createElement("button"); s.type = "button"; s.className = "kay-sil"; s.innerHTML = "<span>Sil</span>"; s.onclick = (ev) => { ev.stopPropagation(); bitir(r, 88, 0); }; r.append(s); } } }; },
    cek: (d, b) => yer(b.r, Math.max(0, b.once - d)),
    birak(d, v, b) { const x = Math.max(0, b.once - d), k = satirKarar(x, -v, b.r.offsetWidth); if (k === "sil") return bitir(b.r, x, v); acik = b.r; if (k === "acik") { yer(b.r, 88); kay(b.r, x, 88); } else kapat(x); } });
  kok.addEventListener("scroll", () => kapat(), { capture: true, passive: true }); kok.addEventListener("click", (e) => { if (acik && !e.target.closest(".kay-sil")) { e.preventDefault(); e.stopPropagation(); kapat(); } }, true);
}
/** Alttan açılan pencere: aşağı çekince kapanır. kap: perde, govde: pencere, liste(): içinde kayan öğe. Perdeye dokunmak da kapatır. */
export function asagiKapat(kap, govde, kapat, liste = () => null) {
  surukle(govde, { eksen: "y",
    izin: (e) => { const l = liste(); return e.target.closest("input,textarea") || (l?.contains(e.target) && l.scrollTop > 0) ? null : { yon: 1, basla() {} }; },
    cek: (d) => { govde.style.transform = `translate3d(0,${Math.max(0, d)}px,0)`; },
    async birak(d, v) { const h = govde.offsetHeight, git = gecerMi(d, v, Math.min(h, 280)), once = `translate3d(0,${Math.max(0, d)}px,0)`; govde.style.transform = ""; await sur(govde, once, git ? `translate3d(0,${h}px,0)` : "translate3d(0,0px,0)", { v }); if (git) kapat(); } });
  kap.addEventListener("click", (e) => { if (e.target === kap) kapat(); });
}
/** Yana çekince sıradaki (+1) ya da önceki (-1). */
export function yanaGec(el, gec) { surukle(el, { eksen: "x", izin: (e) => (e.clientX <= KENAR ? null : {}), cek: () => {}, birak: (d, v) => { if (Math.abs(d) > 56 || Math.abs(v) > SAVUR) gec(d < 0 ? 1 : -1); } }); }
/** tut(yer, parmak): haritaya uzun basma (0,5 sn, tek parmak, 10 px'ten az oynama) ve farede sağ tık. */
export function uzunBas(harita, tut) {
  let z = 0, p = null; const birak = () => { clearTimeout(z); z = 0; };
  harita.on("touchstart", (e) => { birak(); if (e.originalEvent.touches.length > 1) return; p = e.point; z = setTimeout(() => { z = 0; tut(e.lngLat, true); }, 500); });
  harita.on("touchmove", (e) => { if (z && Math.hypot(e.point.x - p.x, e.point.y - p.y) > ESIK) birak(); });
  for (const o of ["touchend", "touchcancel"]) harita.on(o, birak); harita.on("movestart", (e) => { if (e.originalEvent) birak(); }); // haritanın kendi kayması basmayı iptal etmez
  harita.on("contextmenu", (e) => { if (e.originalEvent.pointerType !== "touch" && !("ontouchstart" in window)) tut(e.lngLat, false); });
}
/** Tarayıcıda kurulu Android'in geri tuşu: geri() bir şey kapattıysa uygulamada kalınır. iPhone'da kurulmaz: sistemin kendi kaydırması bizimkiyle çift oynar. */
export function geriTusu(geri) {
  if (globalThis.SapakAndroid || /iPhone|iPad|Macintosh/.test(navigator.userAgent)) return;
  addEventListener("pointerdown", () => history.pushState({ jest: 1 }, ""), { once: true });
  addEventListener("popstate", () => { if (geri()) history.pushState({ jest: 1 }, ""); else history.back(); });
}
