// İlk boyamadan ÖNCE koşar (head, klasik betik). iOS ana ekran uygulaması alt bandı ve durum çubuğu buzunu sayfanın ilk zemin renginden boyuyor:
// tema modülle geç gelince gece temasında kenarlar açık gri kalıyordu (iPhone 2026-12-15). app.js temaUygula son temayı sapak.temaSon'a yazar.
(function () {
  var t = null;
  try { t = new URLSearchParams(location.search).get("tema") || localStorage.getItem("sapak.temaSon"); } catch (e) { /* depo kapalı */ }
  if (t !== "acik" && t !== "koyu") t = matchMedia("(prefers-color-scheme: dark)").matches ? "koyu" : "acik";
  document.documentElement.dataset.tema = t;
  // İlk açılışta (önbellek henüz yokken) bağlantı kopup stil ya da kod dosyası gelmezse sayfa çıplak kalıyordu: en çok 3 kez baştan açılır.
  addEventListener("error", function (e) {
    var l = e.target; if (!l || !(l.tagName === "SCRIPT" || (l.tagName === "LINK" && l.rel === "stylesheet"))) return;
    try { var n = +sessionStorage.getItem("sapak.acilis") || 0; if (n > 2) return; sessionStorage.setItem("sapak.acilis", n + 1); } catch (h) { return; }
    setTimeout(function () { location.reload(); }, 300 * Math.pow(3, n));
  }, true);
  // Kod açılışta düşerse (bozuk sürüm, grafik desteği yok) ekran donuk kalmaz: sebep ve çıkış yolu gösterilir. İkinci denemede kod önbelleği de yenilenir; yerler ve ayarlar durur.
  var acilamadi = function () {
    if (window.__sapakAcildi || document.getElementById("acilamadi") || !document.body) return;
    var d = document.createElement("div"); d.id = "acilamadi"; d.setAttribute("role", "alert");
    d.innerHTML = '<div><b>Sapak açılamadı</b><p>' + (navigator.onLine === false ? "İnternet bağlantını kontrol et." : "Yerlerin ve ayarların duruyor.") + '</p><button type="button">Yeniden dene</button></div>';
    d.querySelector("button").onclick = function () {
      this.disabled = true; this.textContent = "Açılıyor"; var n = 0; try { n = +sessionStorage.getItem("sapak.deneme") || 0; sessionStorage.setItem("sapak.deneme", n + 1); } catch (h) { /* depo kapalı */ }
      if (!n || !navigator.onLine || !window.caches || !navigator.serviceWorker) return location.reload();
      Promise.all([caches.keys().then(function (l) { return Promise.all(l.filter(function (k) { return k.indexOf("sapak-") === 0; }).map(function (k) { return caches.delete(k); })); }), navigator.serviceWorker.getRegistrations().then(function (l) { return Promise.all(l.map(function (r) { return r.unregister(); })); })]).then(function () { location.reload(); }, function () { location.reload(); });
    };
    document.body.append(d);
  };
  addEventListener("error", function (e) { if (!window.__sapakAcildi && e.message) setTimeout(acilamadi, 1500); });
  addEventListener("load", function () { setTimeout(acilamadi, 15000); });
  // Eski kurulum (start_url'de k=2 yok) iPhone'da saydam saat çubuğuyla açılır: web alanı ekrandan saat çubuğu kadar kısadır ve hiçbir öğe alttaki şeride ulaşamaz.
  // Şerit sayfa rengine boyanır, alt güvenli pay iki kez verilmez. Silinip yeniden eklenen kurulumda boşluk hiç oluşmaz.
  if (navigator.standalone && !/[?&]k=2(&|$)/.test(location.search)) {
    var olc = function () { var f = screen.height - innerHeight; document.documentElement.classList.toggle("kisa", innerHeight > innerWidth && f > 20 && f <= 80); };
    document.documentElement.classList.add("eski-kurulum"); olc(); addEventListener("resize", olc);
  }
  if (navigator.standalone) document.documentElement.classList.add("ios-kurulu");
  // Android uygulaması (MainActivity.kt): tarayıcıda olan, uygulama penceresinde olmayan parçalar telefonun kendisine bağlanır.
  var a = window.SapakAndroid; if (!a) return;
  var kur = function (ad, d) { Object.defineProperty(navigator, ad, { value: d, configurable: true }); };
  kur("canShare", function () { return true; });
  kur("share", function (v) { if (v.files) return v.files[0].text().then(function (m) { a.dosya(v.files[0].name, m); }); a.paylas([v.text, v.url].filter(Boolean).join("\n")); return Promise.resolve(); });
  kur("wakeLock", { request: function () { a.ekran(true); return Promise.resolve({ release: function () { a.ekran(false); return Promise.resolve(); } }); } });
  if (!window.speechSynthesis) { // yedek ses: telefonun kendi sesi (Ses.kt)
    var soz = null;
    window.SpeechSynthesisUtterance = function (m) { this.text = m; this.volume = 1; };
    window.speechSynthesis = { getVoices: function () { return []; }, cancel: function () { soz = null; a.sus(); }, speak: function (u) { if (u.volume > 0) { soz = u; a.konus(u.text, u.volume); } } };
    window.__sozBitti = function () { var u = soz; soz = null; if (u && u.onend) u.onend(); };
  }
})();

window.__sapakGeri = function () { // geri tuşu: en üstteki açık pencereyi ya da sayfayı kapatır; ana ekranda ve sürüşte uygulama arkaya gider
  var d = ["#soruVaz", "#yerDuzKapat", "#guncelSonra", "#yenilik .dug-1", "#sayfa-ara .sd", ".ust .sd", "#yerKapat", "#geri"].reduce(function (b, s) { return b || Array.prototype.find.call(document.querySelectorAll(s), function (x) { return x.getClientRects().length && !x.closest(".kopya"); }); }, null); // aynı düğme kapalı sayfalarda da var: görünen aranır
  if (d) d.click(); return !!d;
};
