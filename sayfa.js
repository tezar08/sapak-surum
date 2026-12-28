// Ortak alt sayfa: kesilebilir yay + jest (kademe, lastik, savurma, azaltılmış hareket). Bağımlılık yok; saf kararlar test/sayfa.test.mjs ile sınanır.
export const TEPKI = 0.40, SAVURMA = 500, YON_ESIK = 10, ORNEK_MS = 80;

/** Yayı dt saniye ilerletir; {y, v} döner (y px, v px/sn). sonum 1 = aşımsız. */
export function yayAdimi({ y, v }, hedef, dt, sonum = 1, tepki = TEPKI) {
  const w = (2 * Math.PI) / tepki;
  for (let k = Math.min(dt, 0.064); k > 0; k -= 0.004) { const h = Math.min(k, 0.004); v += (-w * w * (y - hedef) - 2 * sonum * w * v) * h; y += v * h; }
  return { y, v };
}
/** Bırakış: hızlı savurma o yöndeki sonraki kademe (hafif canlı yay), yoksa atılacağı yere en yakın kademe. ys = kademelerin y değerleri. */
export function kademeSec(y, v, ys) {
  const s = [...ys].sort((a, b) => a - b);
  if (Math.abs(v) > SAVURMA) { const h = v > 0 ? s.find((k) => k > y + 1) : s.findLast((k) => k < y - 1); return { y: h ?? (v > 0 ? s.at(-1) : s[0]), sonum: h == null ? 1 : 0.86 }; }
  const atis = y + v * 0.5; // Apple izdüşümü (yavaşlama 0.998): orta hızlı itiş de komşu kademeye gider
  return { y: s.reduce((e, k) => (Math.abs(k - atis) < Math.abs(e - atis) ? k : e)), sonum: 1 };
}
/** Sınırdan d px taşan sürüklemenin ekrandaki karşılığı (artan direnç, H'yi geçmez). */
export const lastik = (d, H) => (Math.sign(d) * Math.abs(d) * 0.55 * H) / (H + 0.55 * Math.abs(d));
/** Son 80 ms'nin hızı (px/sn). Parmak durup kalktıysa 0. ornek = [{t, y}] */
export function hizOlc(ornek, t) {
  const s = ornek.filter((o) => t - o.t <= ORNEK_MS);
  if (s.length < 2 || s.at(-1).t - s[0].t < 8) return 0;
  return ((s.at(-1).y - s[0].y) / (s.at(-1).t - s[0].t)) * 1000;
}

/** Sayfayı kurar. el: üstten konumlu, boyu ekran kadar sayfa; kademeler(): görünür yükseklikler (px, küçükten büyüğe); liste: içeride kayan öğe.
 * asagi(): en küçük kademeden aşağı çekilip bırakılınca (kapattıysa true); cizildi(y, boy): her karede; degisti(no): hedef kademe değişince; azalt(): azaltılmış hareket mi. */
export function sayfaKur({ el, kademeler, liste = () => null, cizildi = () => {}, degisti = () => {}, asagi = () => false, azalt = () => matchMedia("(prefers-reduced-motion:reduce)").matches }) {
  const s = { y: innerHeight, v: 0, kare: 0, no: 0, hedef: innerHeight };
  const ys = () => kademeler().map((b) => innerHeight - b);
  const ciz = () => { el.style.transform = `translate3d(0,${s.y}px,0)`; cizildi(s.y, innerHeight - s.y); };
  function git(hedef, sonum = 1) { // yeni hedef ekrandaki y ve v'den sürer
    cancelAnimationFrame(s.kare); s.hedef = hedef;
    if (azalt()) { s.y = hedef; s.v = 0; ciz(); return; }
    let t0 = performance.now();
    const adim = (t) => {
      const dt = Math.max(0, (t - t0) / 1000); t0 = t; Object.assign(s, yayAdimi(s, hedef, dt, sonum));
      if (Math.abs(s.y - hedef) < 0.3 && Math.abs(s.v) < 8) { s.y = hedef; s.v = 0; } else s.kare = requestAnimationFrame(adim);
      ciz();
    };
    s.kare = requestAnimationFrame(adim);
  }
  const kademeyeGit = (no, sonum) => { s.no = no; degisti(no); git(ys()[no], sonum); };
  let j = null; // sürmekte olan jest
  el.addEventListener("pointerdown", (e) => {
    if (j || (e.pointerType === "mouse" && e.button)) return; // ikinci parmak yok sayılır
    cancelAnimationFrame(s.kare);
    const li = liste(), icte = !!li && li.contains(e.target) && li.scrollHeight > li.clientHeight + 1;
    j = { id: e.pointerId, x0: e.clientX, y0: e.clientY, bas: s.y, li: icte ? li : null, tuttu: false, hareketli: Math.abs(s.v) > 8, t0: e.timeStamp, son: e.clientY, ornek: [{ t: e.timeStamp, y: e.clientY }] }; s.v = 0;
  });
  const listeninMi = (dy) => j.li && s.no === ys().length - 1 && (j.li.scrollTop > 0 || dy < 0); // liste tepede değilken ya da yukarı itilirken jest listenin
  el.addEventListener("pointermove", (e) => {
    if (!j || e.pointerId !== j.id) return;
    const dx = e.clientX - j.x0, dy = e.clientY - j.y0;
    if (!j.tuttu) {
      if (Math.hypot(dx, dy) < YON_ESIK) return;
      if (Math.abs(dx) > Math.abs(dy) || listeninMi(dy)) { birak(false); return; }
      j.tuttu = true; j.y0 = e.clientY; el.setPointerCapture(e.pointerId); el.dataset.surukle = "";
    }
    j.son = e.clientY; j.ornek.push({ t: e.timeStamp, y: e.clientY }); if (j.ornek.length > 12) j.ornek.shift();
    const k = ys(), ust = Math.min(...k), alt = Math.max(...k); let y = j.bas + e.clientY - j.y0;
    if (y < ust) y = ust + lastik(y - ust, innerHeight); else if (y > alt) y = alt + lastik(y - alt, innerHeight);
    s.y = y; ciz();
  });
  function birak(jest, t = performance.now()) {
    const o = j; j = null; delete el.dataset.surukle; if (!o) return;
    if (o.tuttu) addEventListener("click", yut, { capture: true, once: true }), setTimeout(() => removeEventListener("click", yut, { capture: true }), 60);
    if (!jest || !o.tuttu) { if (Math.abs(s.y - s.hedef) > 0.3) git(s.hedef); return; } // yalnız dokunuş: yarım kalan hareket tamamlanır
    s.v = hizOlc(o.ornek, t); const k = ys(), alt = Math.max(...k); if (o.bas >= alt - 2 && t - o.t0 < 4000 && (o.son - o.y0 > 90 || (s.v > SAVURMA && o.son - o.y0 > 24)) && asagi()) return; const h = kademeSec(s.y, s.v, k); kademeyeGit(k.indexOf(h.y), h.sonum);
  }
  const yut = (e) => { if (!e.isTrusted) return; e.stopPropagation(); e.preventDefault(); }; // yalnız parmağın bıraktığı tık yutulur, kapatma düğmesine bizim bastığımız değil
  el.addEventListener("pointerup", (e) => { if (j?.id === e.pointerId) birak(true, e.timeStamp); });
  el.addEventListener("pointercancel", (e) => { if (j?.id === e.pointerId) birak(false); });
  // Liste tepedeyken aşağı çekiş sayfanındır: tarayıcı kaydırmayı başlatmadan durdurulur.
  el.addEventListener("touchmove", (e) => { if (j?.tuttu || (j?.li && !listeninMi(e.touches[0].clientY - j.y0))) e.preventDefault(); }, { passive: false });
  return { durum: s, git, kademeyeGit, sonraki: () => kademeyeGit((s.no + 1) % ys().length), yerlestir: (no = s.no) => { cancelAnimationFrame(s.kare); s.no = no; degisti(no); s.y = s.hedef = ys()[no]; s.v = 0; ciz(); } };
}
