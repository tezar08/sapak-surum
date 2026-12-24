// İlk boyamadan ÖNCE koşar (head, klasik betik). iOS ana ekran uygulaması alt bandı ve durum çubuğu buzunu sayfanın ilk zemin renginden boyuyor:
// tema modülle geç gelince gece temasında kenarlar açık gri kalıyordu (iPhone 2026-12-15). app.js temaUygula son temayı sapak.temaSon'a yazar.
(function () {
  var t = null;
  try { t = new URLSearchParams(location.search).get("tema") || localStorage.getItem("sapak.temaSon"); } catch (e) { /* depo kapalı */ }
  if (t !== "acik" && t !== "koyu") t = matchMedia("(prefers-color-scheme: dark)").matches ? "koyu" : "acik";
  document.documentElement.dataset.tema = t;
})();
