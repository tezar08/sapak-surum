// Sapak POI + engel katmanları (FIRÇA tur 2 taslağı: tasarim/taslaklar/harita-stil-2026-12-14/stil-yamasi.js; Taslak A).
// MapLibre yerleşim kuralı: çakışmaya yalnız symbol katmanı girer; üstteki symbol önce yerleşir. Rota/puck için POI katmanlarının ÜSTÜNE görünmez "engel" sembolleri konur
// (icon-allow-overlap:true + icon-ignore-placement:false) → altındaki POI dairesi/etiketi rotaya ya da puck kutusuna girmez, başka yöne kaçar ya da çizilmez.
// Renk yalnız token (kat.css: --kat-<aile>-zemin/-glif, --kat-halka, --kat-etiket*). Glifler simge/kategori.svg sprite'ından okunur (tek kaynak).
const ROTA_ALTI = "poi-sapak";
  // OpenMapTiles poi: önce subclass, sonra class; ilk eşleşen kazanır (KATEGORI-ESLEME.md sprite id'leri aynen).
  const ALT = [
    [['supermarket', 'convenience', 'greengrocer'], 'k-market'],
    [['bus_stop', 'bus_station', 'tram_stop', 'platform'], 'k-durak'],
    [['charging_station'], 'k-sarj'], [['parking', 'parking_entrance'], 'k-otopark'], [['car_wash', 'car_repair'], 'k-servis'],
    [['station', 'subway', 'halt', 'subway_entrance', 'train_station'], 'k-tren'], [['ferry_terminal'], 'k-iskele'],
    [['atm'], 'k-atm'], [['mall', 'department_store'], 'k-avm'], [['doctors', 'clinic'], 'k-hastane'], [['chemist'], 'k-eczane'],
    [['mosque', 'church', 'synagogue'], 'k-ibadet'], [['police', 'courthouse', 'townhall'], 'k-resmi'],
  ];
  const SINIF = [
    [['fuel'], 'k-akaryakit'], [['hospital'], 'k-hastane'], [['pharmacy'], 'k-eczane'], [['bus'], 'k-durak'],
    [['railway'], 'k-tren'], [['harbor', 'ferry_terminal'], 'k-iskele'], [['aerodrome', 'airport'], 'k-havalimani'],
    [['restaurant', 'fast_food', 'food_court'], 'k-yemek'], [['cafe', 'bar', 'beer', 'ice_cream'], 'k-kafe'],
    [['grocery', 'alcohol_shop', 'bakery'], 'k-market'], [['shop', 'clothing_store'], 'k-avm'], [['car'], 'k-servis'],
    [['bank'], 'k-banka'], [['school', 'college', 'kindergarten'], 'k-okul'], [['place_of_worship'], 'k-ibadet'],
    [['lodging'], 'k-otel'], [['town_hall', 'police', 'post', 'fire_station'], 'k-resmi'], [['park', 'garden', 'playground'], 'k-park'],
    [['beach'], 'k-sahil'],
  ];
  const AILE = { 'k-akaryakit': 'arac', 'k-sarj': 'arac', 'k-otopark': 'arac', 'k-servis': 'arac', 'k-yemek': 'yeme', 'k-kafe': 'yeme',
    'k-market': 'alisveris', 'k-avm': 'alisveris', 'k-hastane': 'saglik', 'k-eczane': 'saglik', 'k-banka': 'hizmet', 'k-atm': 'hizmet',
    'k-okul': 'hizmet', 'k-ibadet': 'hizmet', 'k-otel': 'hizmet', 'k-resmi': 'hizmet', 'k-durak': 'ulasim', 'k-tren': 'ulasim',
    'k-iskele': 'ulasim', 'k-havalimani': 'ulasim', 'k-park': 'doga', 'k-sahil': 'doga', 'k-yer': 'yer' };
  // Öncelik (küçük = önce yerleşir, çakışmada kazanır). Sürücü için önce: hastane, durak, akaryakıt.
  const ONCELIK = { 'k-hastane': 1, 'k-durak': 2, 'k-akaryakit': 3, 'k-tren': 4, 'k-iskele': 4, 'k-eczane': 5, 'k-sarj': 6, 'k-otopark': 7 };
  const oncelik = (s) => ONCELIK[s] || (s === 'k-yer' ? 30 : 15);
  // Taslak A: etiket önce simgenin SAĞINDA (MapLibre çapa adı metnin kendi noktasıdır: 'left' = metin sol kenarı simgede = metin sağda),
  // sığmazsa solda, üstte, altta. Taslak B: önce ALTTA, sonra üstte, sağda, solda. İkisinde de nötr etiket, kırpılma yerine yer değiştirme.
  const CAPA = { A: ['left', 'right', 'top', 'bottom'], B: ['top', 'bottom', 'left', 'right'] };
  const BOY = { A: [['', 24], ['-b', 30]], B: [['', 22], ['-b', 30]] };
  let YER_ADI; // liberty yer adı katmanı (label_*/place*): POI ve engeller bunun altına girer, yer adları en üstte kalır

  // Glifler simge/kategori.svg (arama ekranıyla aynı sprite): her <symbol> → { id: "<g ...>iç</g>" }; ham veri dosyası tutulmaz.
  async function glifOku(url = "simge/kategori.svg") {
    const dok = new DOMParser().parseFromString(await (await fetch(url)).text(), "image/svg+xml"), sonuc = {};
    for (const s of dok.querySelectorAll("symbol")) sonuc[s.id] = `<g fill="currentColor" fill-rule="evenodd">${s.innerHTML}</g>`;
    return sonuc;
  }

  function sprite(p) {
    for (const [l, s] of ALT) if (l.includes(p.subclass)) return s;
    for (const [l, s] of SINIF) if (l.includes(p.class)) return s;
    return 'k-yer';
  }
  // Durak tekilleştirme: aynı ad + aynı sprite, <= esikM metre → tek nokta. Tur 2: ORTA nokta değil İLK gerçek durak konumu (orta nokta yolun iki yakası arasında = yolun içine düşüyordu).
  function tekil(ozellikler, esikM = 160) {
    const kume = [];
    for (const f of ozellikler) {
      const [x, y] = f.geometry.coordinates, s = f.properties.s, ad = f.properties.ad;
      const kx = 111320 * Math.cos((y * Math.PI) / 180), ky = 111320;
      const k = kume.find((c) => c.s === s && c.ad === ad && Math.hypot((c.x - x) * kx, (c.y - y) * ky) <= esikM);
      if (k) k.n++; else kume.push({ s, ad, x, y, n: 1, p: f.properties });
    }
    return kume.map((c) => ({ type: 'Feature', properties: c.p, geometry: { type: 'Point', coordinates: [c.x, c.y] } }));
  }
  const tok = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
  function karis(a, b, t) { // token iki rengini oranla karıştırır; yeni renk uydurmaz
    const c = document.createElement('canvas').getContext('2d'), h = (v) => { c.fillStyle = v; const s = c.fillStyle; return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); };
    const A = h(a), B = h(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
  }
  // Sprite: dolu glif + üstten ışık gradyanlı aile dairesi + beyaz halka + yumuşak gölge (KISITLAR:51). 2x çözünürlük.
  function resim(id, ic, cap) {
    const a = AILE[id], z = tok('--kat-' + a + '-zemin'), gl = tok('--kat-' + a + '-glif'), hal = tok('--kat-halka');
    const ust = karis(z, tok('--kat-isik'), 0.22), alt = karis(z, tok('--kat-karanlik'), 0.12);
    const W = cap + 8, r = cap / 2, c = W / 2, gs = cap * 0.56, o = c - gs / 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${W * 2}" viewBox="0 0 ${W} ${W}">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ust}"/><stop offset="1" stop-color="${alt}"/></linearGradient>
<filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.4"/></filter></defs>
<circle cx="${c}" cy="${c + 1.2}" r="${r}" fill="${tok('--kat-karanlik')}" opacity=".32" filter="url(#f)"/>
<circle cx="${c}" cy="${c}" r="${r - 0.9}" fill="url(#g)" stroke="${hal}" stroke-width="1.8"/>
<svg x="${o}" y="${o}" width="${gs}" height="${gs}" viewBox="0 0 24 24" color="${gl}" style="color:${gl}">${ic}</svg></svg>`;
    return new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  }

  // Semt/mahalle/köy etiketleri: metin boyutu +1 (interpolate çıktılarına eklenir; zoom ifadesi '+' içine sarılamaz) ve rengi --p-yazi2'ye çek.
  const artir = (v, n = 1) => (typeof v === 'number' ? v + n : Array.isArray(v) && (v[0] === 'interpolate' || v[0] === 'interpolate-hcl' || v[0] === 'interpolate-lab')
    ? v.map((x, i) => (i >= 3 && i % 2 === 0 ? artir(x, n) : x)) : Array.isArray(v) && v[0] === 'step' ? v.map((x, i) => (i >= 2 && i % 2 === 0 ? artir(x, n) : x)) : v);
  const koyuMu = () => document.documentElement.dataset.tema === 'koyu';
  const YER_ETIKET = /^label_(other|village|town)$/;
  function yerAdiBelirginlestir(m) {
    for (const l of m.getStyle().layers) if (l.type === 'symbol' && YER_ETIKET.test(l.id)) {
      const b = m.getLayoutProperty(l.id, 'text-size'); const town = l.id === 'label_town'; // MİMAR 1.0.10: z16 hiyerarşi, semt/ilçe adı +2 ve kalın; mahalle/köy +1
      if (b != null) m.setLayoutProperty(l.id, 'text-size', artir(b, town ? 2 : 1));
      if (town) m.setLayoutProperty(l.id, 'text-font', ['Noto Sans Bold']);
      m.setPaintProperty(l.id, 'text-color', tok('--p-yazi2'));
      if (koyuMu()) { m.setPaintProperty(l.id, 'text-halo-color', tok('--kat-etiket-hale')); m.setPaintProperty(l.id, 'text-halo-width', 1.2); m.setPaintProperty(l.id, 'text-halo-blur', 0.5); } // koyuda siyah ışıltı yok; açıkta stil varsayılanı (beyaz)
    }
  }
  const bagli = new Map(); // olay → işlev: tema değişince yeniden kurulurken eski dinleyici sökülür (yoksa her karede kat kat iş)
  function bagla(m, ad, olay, f) { const k = ad + olay; if (bagli.has(k)) m.off(olay, bagli.get(k)); bagli.set(k, f); m.on(olay, f); }
  async function kur(m, { taslak = 'A', glif, kaynakKatman = 'poi', surus = true } = {}) {
    const T = taslak === 'B' ? 'B' : 'A';
    for (const [id, ic] of Object.entries(glif)) {
      if (!AILE[id]) continue; // arama-only glifler (sokak, adres, konut, bölge) haritada yok
      for (const [ek, cap] of BOY[T]) { const im = await resim(id, ic, cap); if (!im) continue; if (m.hasImage(id + ek)) m.removeImage(id + ek); m.addImage(id + ek, im, { pixelRatio: 2 }); /* tema rengi değişmiş olabilir */ }
    }
    if (!m.hasImage('engel-bos')) m.addImage('engel-bos', { width: 2, height: 2, data: new Uint8Array(16) }); // tam saydam 2x2
    for (const l of m.getStyle().layers) {
      if (/^poi_/.test(l.id)) m.setLayoutProperty(l.id, 'visibility', 'none');
      // highway shield: liberty kalkan sprite'ı bu stilde eksik, içi boş beyaz kutu çiziyordu (Argus 1.0.6) → gizli; yol adı etiketi yeter
      if (l.type === 'symbol' && /shield/.test(l.id)) m.setLayoutProperty(l.id, 'visibility', 'none');
    }
    m.addSource('poi-sapak', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    YER_ADI = m.getStyle().layers.find((l) => /^(label_|place)/.test(l.id))?.id;
    // MİMAR 1.0.10: text-padding 8 = aynı adlı iskele/durak etiketi komşuda tekrarlanmasın.
    // Nötr etiket (MİMAR düzeltme 1): açık --murekkep + beyaz hale, koyu --yazi + siyah hale (ek.css --kat-etiket*), hale 2,5. Aile rengi yalnız dairede.
    const yazi = tok('--kat-etiket'), hale = tok('--kat-etiket-hale'), olaganRenk = tok('--p-yazi2') || yazi; // olağan POI daha soluk (öncelikli POI ile yer adı arasında kademe)
    // Üç katman, zoom eşiği minzoom ile: öncelikli z14.5 · olağan z16 · adsız/yer z17. Sürüşte (surus) etiket zorunlu: text-optional false →
    // etiketi yerleşemeyen POI'nin dairesi de çizilmez (MİMAR düzeltme 4). Gezinmede eski davranış (etiket isteğe bağlı, zoomla açılır).
    // MİMAR 1.0.9: açılış zoomunda (~13,5) etiket yığılmasın → yalnız sürücü için kritik POI (hastane, durak, akaryakıt: o<=3) z15'te; eczane/şarj/otopark/tren dahil dükkân, yemek, genel POI z16'dan.
    KAT = [[ROTA_ALTI, 15, ['<=', ['get', 'o'], 3], 15, 1.55], [ROTA_ALTI + '-olagan', 16, ['all', ['>', ['get', 'o'], 3], ['<', ['get', 'o'], 30]], 16.5, 1.35], [ROTA_ALTI + '-yer', 17, ['>=', ['get', 'o'], 30], 17.5, 1.35]];
    ETIKET = (z) => (surus ? ['get', 'ad'] : ['step', ['zoom'], '', z, ['get', 'ad']]);
    yolYazi = new Map(m.getStyle().layers.filter((l) => /^highway-name/.test(l.id)).map((l) => [l.id, m.getLayoutProperty(l.id, 'text-size')]));
    for (const [id, mz, filtre, etiketZ, ofs] of KAT) m.addLayer({ id, type: 'symbol', source: 'poi-sapak', minzoom: mz, filter: filtre,
      layout: {
        'symbol-sort-key': ['get', 'o'], 'symbol-z-order': 'auto',
        'icon-image': id === ROTA_ALTI ? ['concat', ['get', 's'], '-b'] : ['get', 's'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 15, 0.8, 16, 1], 'icon-padding': 4, 'icon-allow-overlap': false, 'icon-optional': false,
        'icon-pitch-alignment': 'viewport', 'icon-rotation-alignment': 'viewport',
        'text-field': ETIKET(etiketZ),
        'text-font': ['Noto Sans Bold'], 'text-size': id === ROTA_ALTI + '-olagan' ? ['interpolate', ['linear'], ['zoom'], 15, 12.5, 16, 12, 17, 14] : ['interpolate', ['linear'], ['zoom'], 15, 12.5, 17, 14], // olağan POI z16'da 12 (yer adlarının altında kalsın)
        'text-variable-anchor': CAPA[T], 'text-radial-offset': ofs, 'text-justify': 'auto', 'text-max-width': 8, 'text-optional': !surus,
        'text-padding': 8, 'text-letter-spacing': 0.01, 'text-pitch-alignment': 'viewport',
      },
      paint: { 'text-color': id === ROTA_ALTI + '-olagan' ? olaganRenk : yazi, 'text-halo-color': hale, 'text-halo-width': koyuMu() ? 1.2 : 2.5, 'text-halo-blur': koyuMu() ? 0.5 : 0 },
    }, YER_ADI);
    yerAdiBelirginlestir(m);
    const yenile = () => {
      const ham = m.querySourceFeatures('openmaptiles', { sourceLayer: kaynakKatman }).filter((f) => f.geometry.type === 'Point' && (f.properties.name || f.properties['name:tr']));
      const f = ham.map((x) => { const s = sprite(x.properties); return { type: 'Feature', geometry: x.geometry,
        properties: { s, a: AILE[s], ad: x.properties['name:tr'] || x.properties.name, o: oncelik(s) } }; });
      m.getSource('poi-sapak')?.setData({ type: 'FeatureCollection', features: tekil(f) });
    };
    let zz; bagla(m, 'poi', 'sourcedata', (e) => { if (e.sourceId === 'openmaptiles' && e.isSourceLoaded) { clearTimeout(zz); zz = setTimeout(yenile, 150); } });
    yenile();
    return { yenile };
  }

  // Sürüş kipi (MİMAR Z1): yol okunsun diye yer adı yok, yalnız sürücünün işine yarayan simgeler, yol adları 14 px, rota çevresi 24 px boş. Kapanınca kur()'daki değerler geri gelir.
  let KAT = [], ETIKET, yolYazi = new Map(), surusAcik = false;
  const SURUS_SIMGE = ['in', ['get', 's'], ['literal', ['k-akaryakit', 'k-otopark', 'k-hastane']]], ROTA_PAY = 3, SURUS_ROTA_PAY = 24;
  function surusKipi(m, acik) {
    surusAcik = acik; if (m.getLayer('engel-kenar')) m.setLayoutProperty('engel-kenar', 'visibility', acik ? 'none' : 'visible'); // sürüşte yer adı yok: ekran kenarı engeli her karede boşuna yeniden kurulmasın
    for (const [id, , filtre, etiketZ] of KAT) if (m.getLayer(id)) { m.setFilter(id, acik ? ['all', filtre, SURUS_SIMGE] : filtre); m.setLayoutProperty(id, 'text-field', acik ? '' : ETIKET(etiketZ)); }
    for (const l of m.getStyle()?.layers ?? []) if (/^label_/.test(l.id)) m.setLayoutProperty(l.id, 'visibility', acik ? 'none' : 'visible');
    for (const [id, boy] of yolYazi) m.setLayoutProperty(id, 'text-size', acik ? 14 : boy);
    if (m.getLayer('engel-rota')) m.setLayoutProperty('engel-rota', 'icon-padding', acik ? SURUS_ROTA_PAY : ROTA_PAY);
  }

  // Görünmez engeller (MİMAR düzeltme 2). Hepsi POI katmanlarının ÜSTÜNDE (YER_ADI'nın hemen altı) → POI'den önce yerleşir.
  // rotaPadPx: yalnız rota çizgisinin kendisi (STARK 2026-12-14: yol kenarındaki durak görünsün, rota üstü boş kalsın). puckYaricapPx: DOM puck 30 px → 15; kutu yarıçapı = 15 + 8.
  function engelKur(m, { rotaKaynak = 'rota', rotaPadPx = ROTA_PAY, puckYaricapPx = 15, kenar = true } = {}) {
    const ortak = { 'icon-image': 'engel-bos', 'icon-allow-overlap': true, 'icon-ignore-placement': false,
      'icon-rotation-alignment': 'viewport', 'icon-pitch-alignment': 'viewport' };
    const bos = { type: 'FeatureCollection', features: [] };
    m.addLayer({ id: 'engel-rota', type: 'symbol', source: rotaKaynak, layout: { ...ortak, 'symbol-placement': 'line', 'symbol-spacing': 8, 'icon-padding': rotaPadPx } }, YER_ADI);
    m.addSource('engel-puck', { type: 'geojson', data: bos });
    m.addLayer({ id: 'engel-puck', type: 'symbol', source: 'engel-puck', layout: { ...ortak, 'icon-padding': puckYaricapPx + 8 - 1 } }, YER_ADI);
    if (kenar) { // ekran kenarı: kenardan taşan etiket kırpılmak yerine öbür çapaya geçer ya da çizilmez (MİMAR düzeltme 3, "kırpılan 0")
      m.addSource('engel-kenar', { type: 'geojson', data: bos });
      m.addLayer({ id: 'engel-kenar', type: 'symbol', source: 'engel-kenar', layout: { ...ortak, 'symbol-placement': 'line', 'symbol-spacing': 6, 'icon-padding': 3 } }, YER_ADI);
      const cerceve = () => { if (surusAcik) return; const c = m.getCanvas(), w = c.clientWidth - 1, h = c.clientHeight - 1, i = 1;
        const k = [[i, i], [w, i], [w, h], [i, h], [i, i]].map((p) => m.unproject(p).toArray());
        m.getSource('engel-kenar')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: k } }); };
      let raf = 0; const kisik = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; cerceve(); }); }; // sürüşte 'move' + rAF kısma (kare başına en çok 1)
      cerceve(); bagla(m, 'kenar', 'move', kisik); bagla(m, 'kenar', 'resize', kisik);
    }
    return { puck: (ll) => m.getSource('engel-puck')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: ll } }) };
  }
  /** Dokunulan noktadaki yer (parmak payı 14 px) ya da null. */
  function dokunulan(m, p) {
    const f = m.queryRenderedFeatures([[p.x - 14, p.y - 14], [p.x + 14, p.y + 14]], { layers: KAT.map((k) => k[0]).filter((id) => m.getLayer(id)) })[0];
    return f?.properties.ad ? { ad: f.properties.ad, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] } : null;
  }
export { dokunulan, kur, engelKur, surusKipi, tekil, sprite, glifOku, ROTA_ALTI };
