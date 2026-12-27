# Bildirimler

Sapak APK'sı ve bu sayfa şu veri ve hizmetleri kullanır:

- **Yol verisi:** © OpenStreetMap katkıcıları, Open Database License (ODbL) 1.0 — https://www.openstreetmap.org/copyright
  Kaynak: BBBike İstanbul çıkarımı (download.bbbike.org). Değiştirildi: kavşaklardan bölünmüş kenarlar, 0,1° karolar, ikili biçim.
  1.2.1 ve sonrası APK yalnız bu sayfayı açar, veri taşımaz; 1.0.x APK'larında türetilmiş veritabanı `assets/yol/` altındadır (`assets/yol/LISANS`). Yeniden üretim: `python tools/yolveri/yolveri.py --kaynak yok` (girdi: aynı BBBike çıkarımı). İsteyene türetilmiş veritabanı ODbL 4.4 uyarınca sağlanır.
  Bu sayfadaki `yol/<sürüm>/` klasörü aynı kaynaktan türetilmiş yol yüzeyi karolarıdır (ODbL 1.0); yeniden üretim girdisi ve yöntemi isteyene verilir.
- **Yer dizini:** `yerler-*.txt`, © OpenStreetMap katkıcıları (ODbL 1.0). Aynı İstanbul çıkarımından yer ve sokak adları; değiştirildi: ad, tür, ilçe, mahalle, konum ve önem sütunlarına indirgendi. Yeniden üretim yöntemi isteyene verilir.
- **Harita karoları:** © OpenFreeMap, © OpenMapTiles, © OpenStreetMap katkıcıları.
- **Arama, rota ve trafik:** © TomTom (çevrimiçi hizmet; veri APK'da saklanmaz).
- **Hava:** Open-Meteo (CC BY 4.0).
- **Otopark doluluğu:** İSPARK, İBB Açık Veri Portalı (data.ibb.gov.tr); çevrimiçi hizmet.
- **Sabit hız kameraları:** `kamera.json`, © OpenStreetMap katkıcıları (ODbL 1.0).

Bu sürüm yükseklik/eğim verisi içermez.

Sayfadaki açık kaynak parçalar:

- **MapLibre GL JS** 5.24.1 — BSD-3-Clause — https://github.com/maplibre/maplibre-gl-js
- **Yazgı TTS 1** (yol tarifi sesleri; yapay zekâ ile üretildi, gerçek bir kişiye ait değildir) — © 2026 Erkam Kavak, Apache-2.0 — https://huggingface.co/erkamk/yazgi-tts-1
- **Overpass** yazı tipi — SIL Open Font License 1.1; metin: `yazi/Overpass-OFL.txt`
