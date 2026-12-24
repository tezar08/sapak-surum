// Yerel veri (hesapsız, tek kaynak = localStorage). KISITLAR 2026-12-13: yalnız kullanıcının seçtiği hedefin adı+koordinatı (Ev/İş/son 10), son konum ve yarım kalan sürüş saklanır;
// arama yanıtı, liste ve adres alanları saklanmaz. Saf işlevler (DOM yok) birim testlenir.
export const SON_SAYI = 10;
export const VARSAYILAN = { mod: "car", ucretli: false, feribot: false, alt: 2, ses: "ac", sesTur: "noral", sesAd: "", erken: false, duzey: 100, hiz: 1, tema: "sistem", bina3b: true, hizGoster: true, sinirUyari: false, takipS: 10, ekranAcik: true, trafik: false, yakitL: null, yakitTL: null };

export function oku(ls, k, v) { try { const s = ls.getItem(k); return s == null ? v : JSON.parse(s); } catch { return v; } }
export function yaz(ls, k, v) { try { ls.setItem(k, JSON.stringify(v)); } catch { /* depolama dolu/kapalı: ayar bu oturumda kalır */ } }

/** Ayarlar: sapak.ayar (JSON) + eski anahtarlardan (sapak.tema/ayrinti/hiz) tek seferlik göç. */
export function ayarYukle(ls) {
  const kayit = oku(ls, "sapak.ayar", null);
  if (kayit) return { ...VARSAYILAN, ...kayit };
  const a = { ...VARSAYILAN };
  const eskiTema = ls.getItem("sapak.tema"); if (["sistem", "acik", "koyu"].includes(eskiTema)) a.tema = eskiTema;
  const eskiAyr = ls.getItem("sapak.ayrinti");
  if (eskiAyr === "YALNIZ_UYARI") a.ses = "uyari"; else if (eskiAyr === "AYRINTILI") a.erken = true;
  const eskiHiz = Number(ls.getItem("sapak.hiz")); if (eskiHiz >= 0.7 && eskiHiz <= 1.4) a.hiz = eskiHiz;
  return a;
}
export const ayarKaydet = (ls, a) => yaz(ls, "sapak.ayar", a);
/** Ses seçimi → core anons ayrıntı düzeyi. */
export const ayrintiDuzeyi = (a) => (a.ses === "uyari" ? "YALNIZ_UYARI" : a.erken ? "AYRINTILI" : "NORMAL");

const anah = (y) => `${y.lat.toFixed(4)},${y.lon.toFixed(4)}`;
const temiz = (y, t) => ({ ad: String(y.ad).slice(0, 120), lat: Number(y.lat), lon: Number(y.lon), t });
/** Son gidilenler: aynı nokta başa taşınır (tekrar yok), en çok SON_SAYI. Yalnız ad+koordinat+zaman. */
export function sonEkle(liste, yer, t) {
  if (!Number.isFinite(yer.lat) || !Number.isFinite(yer.lon) || !yer.ad) return liste;
  return [temiz(yer, t), ...liste.filter((x) => anah(x) !== anah(yer))].slice(0, SON_SAYI);
}
/** Silinen satır(lar)ı geri koy (Geri al): i konumuna, en çok SON_SAYI, tekrar yok. */
export const geriKoy = (liste, yerler, i) => { const k = new Set(liste.map(anah)); const ek = yerler.filter((y) => !k.has(anah(y))); return [...liste.slice(0, i), ...ek, ...liste.slice(i)].slice(0, SON_SAYI); };
export const KAYIT_SAYI = 20;
/** Park ettiğim yer (tek kayıt, kullanıcının kendi konumu): ad+koordinat+zaman; geçersiz koordinat → null (eski kayıt korunur). */
export const parkYer = (lat, lon, t) => (Number.isFinite(lat) && Number.isFinite(lon) ? { ad: "Park ettiğim yer", lat, lon, t } : null);
/** Kayıtlı yer: varsa çıkar, yoksa başa ekle (kullanıcının kendi seçimi; yalnız ad+koordinat). */
export function kayitDegistir(liste, y) {
  const var_ = liste.some((x) => anah(x) === anah(y));
  return var_ ? liste.filter((x) => anah(x) !== anah(y)) : [{ ad: String(y.ad).slice(0, 120), lat: Number(y.lat), lon: Number(y.lon), t: y.t }, ...liste].slice(0, KAYIT_SAYI);
}
/** Bitirilen sürüşü toplama ekle (km toplam + ay anahtarı "YYYY-AA"). */
export function istatistikEkle(ist, km, tarih) {
  const ay = `${tarih.getFullYear()}-${String(tarih.getMonth() + 1).padStart(2, "0")}`;
  const o = ist.ay?.[ay] ?? { km: 0, surus: 0 };
  return { km: (ist.km ?? 0) + km, surus: (ist.surus ?? 0) + 1, ay: { ...ist.ay, [ay]: { km: o.km + km, surus: o.surus + 1 } } };
}
export const ayAnahtari = (tarih) => `${tarih.getFullYear()}-${String(tarih.getMonth() + 1).padStart(2, "0")}`;
/** "Bugün" / "Dün" / "3 gün önce" / "12 Aralık" (yerel takvim günü farkı). */
export function goreceTarih(t, simdi, ayAdi = (d) => d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })) {
  if (t == null || Number.isNaN(new Date(t).getTime())) return ""; // zamansız/bozuk kayıt: "Invalid Date" yazma
  const gun = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const fark = Math.round((gun(simdi) - gun(new Date(t))) / 864e5);
  if (fark <= 0) return "Bugün"; if (fark === 1) return "Dün"; if (fark < 7) return `${fark} gün önce`;
  return ayAdi(new Date(t));
}
/** Güncelleme sonrası ilk açılış mı? gorulen yoksa ilk kurulum: gösterme (çağıran yalnız kaydeder). Sürümler "a.b.c" sayısal. */
/** Görülen sürüm kaydı, yenilik sisteminden önceki sürümü kullanmış biri için yoktur: başka sapak.* verisi varsa güncellemedir ("0.0.0"), yoksa ilk kurulum (null). */
export const gorulenSurum = (anahtarlar, kayit) => kayit ?? (anahtarlar.some((k) => k.startsWith("sapak.") && k !== "sapak.gorulenSurum" && k !== "sapak.temaSon" && k !== "sapak.sonKonum" && k !== "sapak.surus") ? "0.0.0" : null);
export function yenilikGoster(gorulen, mevcut) {
  if (!gorulen) return false;
  const a = gorulen.split(".").map(Number), b = mevcut.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return b[i] > a[i];
  return false;
}

// Sürüş kaydı (iPhone sayfayı sürüşte kapatırsa "Yolculuğa devam et"): yalnız hedef ad+koordinat, mod ve zaman. Rota/konum izi saklanmaz.
export const SURUS_YENI_MS = 2 * 3600 * 1000;
export const surusKaydi = (hedef, mod, t) => (hedef && Number.isFinite(hedef.lat) && Number.isFinite(hedef.lon) && hedef.ad ? { ad: String(hedef.ad).slice(0, 120), lat: Number(hedef.lat), lon: Number(hedef.lon), mod: ["car", "bicycle", "pedestrian"].includes(mod) ? mod : "car", t } : null);
/** Geçerli (≤2 saat, bozuk değil) kayıt ya da null; eski/bozuk kayıt yok sayılır. */
export const surusTeklifi = (k, simdi) => (k && Number.isFinite(k.t) && simdi - k.t >= 0 && simdi - k.t <= SURUS_YENI_MS ? surusKaydi(k, k.mod, k.t) : null);
