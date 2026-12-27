// İlk boyamadan ÖNCE koşar (head, klasik betik). iOS ana ekran uygulaması alt bandı ve durum çubuğu buzunu sayfanın ilk zemin renginden boyuyor:
// tema modülle geç gelince gece temasında kenarlar açık gri kalıyordu (iPhone 2026-12-15). app.js temaUygula son temayı sapak.temaSon'a yazar.
(function () {
  var t = null;
  try { t = new URLSearchParams(location.search).get("tema") || localStorage.getItem("sapak.temaSon"); } catch (e) { /* depo kapalı */ }
  if (t !== "acik" && t !== "koyu") t = matchMedia("(prefers-color-scheme: dark)").matches ? "koyu" : "acik";
  document.documentElement.dataset.tema = t;
  // Eski kurulum (start_url'de k=2 yok) iPhone'da saydam saat çubuğuyla açılır: web alanı ekrandan saat çubuğu kadar kısadır ve hiçbir öğe alttaki şeride ulaşamaz.
  // Şerit sayfa rengine boyanır, alt güvenli pay iki kez verilmez. Silinip yeniden eklenen kurulumda boşluk hiç oluşmaz.
  if (navigator.standalone && !/[?&]k=2(&|$)/.test(location.search)) {
    var olc = function () { var f = screen.height - innerHeight; document.documentElement.classList.toggle("kisa", innerHeight > innerWidth && f > 20 && f <= 80); };
    document.documentElement.classList.add("eski-kurulum"); olc(); addEventListener("resize", olc);
  }
  if (navigator.standalone) document.documentElement.classList.add("ios-kurulu");
})();
