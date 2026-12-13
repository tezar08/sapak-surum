// app/rota/OrnekVeri.kt aynası: anahtarsız örnek (gerçek yol verisi DEĞİL). TomTom anahtarı PWA'ya gömülmez.
const bas = [41.0422, 29.0083], son = [41.023, 29.0262];
export const ORNEK_ROTALAR = [
  { ad: "Hızlı (örnek)", nokta: [bas, son], mesafeM: 2800, sureS: 900, gecikmeS: 240,
    manevralar: [{ tur: "duz", sokak: "Dik Sk.", mesafeM: 0 }, { tur: "sol", sokak: "Merdiven Sk.", mesafeM: 400 }, { tur: "varis", sokak: "Karaköy", mesafeM: 2800 }] },
  { ad: "Rahat (örnek)", nokta: [bas, son], mesafeM: 3100, sureS: 1080, gecikmeS: 0,
    manevralar: [{ tur: "duz", sokak: "Sahil Yolu", mesafeM: 0 }, { tur: "varis", sokak: "Karaköy", mesafeM: 3100 }] },
];
