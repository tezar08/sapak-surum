// Sürüş ekranının yön levhası: dönüş oku, mesafe ve ad. Renk gerçek levhadan: otoyol yeşil, devlet yolu mavi, şehir içi beyaz (gece koyu gri).
// Oklar 48 birimlik ızgarada, gövde 8 birim. Sol yönler sağın aynasıdır; soluk kol sapılmayan yoldur.
const G = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="8"/>`, U = (d) => `<path d="${d}" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`;
const SAG = {
  sag: G("M14 45V25c0-6.6 3.4-10 10-10h7") + U("M45 15 29.5 26.5v-23z"),
  hafif: G("M16 45V36c0-4.5 1.2-7.2 4.3-10.3L29 17") + U("M40.5 5.5 36.7 26.5 19.5 9.3z"),
  cikis: `<path d="M12 38V3" fill="none" stroke="currentColor" stroke-width="8" opacity=".42"/>` + G("M12 45v-3c0-4.5 1.2-7.2 4.3-10.3L31 17") + U("M43.5 4.5 39.7 25.5 22.5 8.3z"),
  keskin: G("M12 45V17c0-7.5 7.5-10 12.5-5L33 20.5") + U("M44.5 32 40.7 11 23.5 28.2z"),
};
const TEK = {
  duz: G("M24 45V18") + U("M24 4 35.5 19.5h-23z"), uturn: G("M35 45V17.5a11 11 0 0 0-22 0V29") + U("M13 43.5 1.5 28h23z"),
  varis: `<path fill="currentColor" fill-rule="evenodd" d="M24 46S7.5 31.5 7.5 19a16.5 16.5 0 0 1 33 0C40.5 31.5 24 46 24 46zm0-20.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z"/>`,
};
/** Dönel kavşak: çıkışın yönü (0 düz, 90 sağ, -90 sol) ve ortada kaçıncı çıkış olduğu (bilinmiyorsa boş). */
function kavsakOk(aci, no) {
  const R = 12, t = (aci * Math.PI) / 180, x = Math.sin(t), y = -Math.cos(t), cx = 24 - 4 * x, cy = 23 - 4 * y, n = (v) => v.toFixed(1), nk = (a, b = 0) => `${n(cx + x * a - y * b)} ${n(cy + y * a + x * b)}`;
  return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${R}" fill="none" stroke="currentColor" stroke-width="6" opacity=".42"/><path d="M${n(cx)} 47V${n(cy + R)}A${R} ${R} 0 ${aci < 0 ? 1 : 0} 0 ${nk(R)}L${nk(R + 4)}" fill="none" stroke="currentColor" stroke-width="7"/><path d="M${nk(R + 14)}L${nk(R + 3, 9)}L${nk(R + 3, -9)}z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>${no ? `<text x="${n(cx)}" y="${n(cy + 5.6)}" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">${+no}</text>` : ""}`;
}
/** Manevranın oku (svg içi). Çıkış numarası ya da otoyol varsa sapılmayan yol da soluk görünür. */
export function levhaOku(m) {
  const ok = m?.ok ?? m?.tur; if (ok === "kavsak") return kavsakOk({ sag: 90, sol: -90 }[m.tur] ?? 0, m.kavsak);
  const [, tur, yon] = /^(hafif|keskin)?(sag|sol)$/i.exec(ok ?? "") ?? []; if (!yon) return TEK[ok] ?? TEK.duz;
  const s = SAG[tur === "hafif" && (m.cikisNo || m.otoyol) ? "cikis" : tur ?? "sag"]; return /sol/i.test(yon) ? `<g transform="matrix(-1 0 0 1 48 0)">${s}</g>` : s;
}
/** Yolun levha rengi. */
export const levhaTuru = (sinif) => (/^motorway/.test(sinif) ? "otoyol" : /^trunk/.test(sinif) ? "devlet" : "sehir");
const KISA = [["Caddesi", "Cd."], ["Bulvarı", "Blv."], ["Sokağı", "Sk."], ["Sokak", "Sk."], ["Mahallesi", "Mah."], ["Kavşağı", "Kvş."]];
export const kisalt = (ad) => KISA.reduce((a, [uzun, kisa]) => a.replace(new RegExp(uzun + "(?=\\s|$)", "u"), kisa), ad);
/** Adı kutuya yazar, sığmazsa sırayla: tür sözcüğü kısalır (sokak levhasındaki gibi) → yazı küçülür → "yönüne" düşer → çıkış numarası kalkar. */
export function adYaz(kutu, ad) {
  if (kutu.dataset.ad === ad && kutu.dataset.en === String(innerWidth)) return; kutu.dataset.ad = ad; kutu.dataset.en = innerWidth;
  const [son, no] = ad.split(" · ").reverse(), cikis = document.createElement("span"), yer = document.createElement("span"); cikis.className = "lv-cikis no"; yer.className = "lv-yer"; kutu.replaceChildren(cikis, yer);
  const sigar = () => Math.round(yer.offsetHeight / parseFloat(getComputedStyle(yer).lineHeight)) <= (cikis.hidden ? 2 : 1) && yer.scrollWidth <= yer.clientWidth;
  kutu.classList.remove("sik"); cikis.textContent = no ?? ""; cikis.hidden = !no; yer.textContent = son;
  for (const adim of [() => {}, () => (yer.textContent = kisalt(son)), () => kutu.classList.add("sik"), () => !cikis.hidden && (yer.textContent = kisalt(son).replace(/ yönüne$/, "")), () => { cikis.hidden = true; yer.textContent = kisalt(son); }]) { adim(); if (sigar()) return; }
}
