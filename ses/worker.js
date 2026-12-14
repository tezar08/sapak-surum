// Nöral Türkçe TTS (zerre-tts, Apache-2.0) çalışma parçacığı: ONNX Runtime Web (wasm) + sözlük/kural fonemleştirici.
// Gelen: {type:"load"} · {type:"speak", id, text, voice, speed}. Giden: ready · done{audio,sampleRate,modelMs} · error.
// Üretilen ses yalnız bellekte (Float32Array) ana parçacığa aktarılır, diske yazılmaz.
const ORT_YOL = new URL("../vendor/ort/", self.location.href).href;
importScripts(ORT_YOL + "ort.wasm.min.js", new URL("phonemize-tr.js", self.location.href).href);
let oturum, ayar, sozluk;
const PEAK = 0.99;

async function sentez(f, ses, hiz) {
  const n = f.ids.length;
  const dizi = (v) => new ort.Tensor("int64", BigInt64Array.from(v.map(BigInt)), [1, n]);
  const sayi = (v) => new ort.Tensor("float32", Float32Array.from([v]), [1]);
  const c = await oturum.run({ tokens: dizi(f.ids), stress: dizi(f.stress), voice: new ort.Tensor("int64", BigInt64Array.from([BigInt(ses)]), [1]), speed: sayi(hiz), pitch_shift: sayi(0), pitch_range: sayi(1) });
  return c.audio.data;
}

onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      sozluk = await (await fetch(new URL("lexicon-tr.json", self.location.href))).json();
      ayar = await (await fetch(new URL("model.json", self.location.href))).json();
      const bayt = new Uint8Array(await (await fetch(new URL("model.onnx", self.location.href))).arrayBuffer());
      ort.env.wasm.wasmPaths = ORT_YOL; ort.env.wasm.numThreads = 1; // COOP/COEP yok: tek iş parçacığı
      oturum = await ort.InferenceSession.create(bayt, { executionProviders: ["wasm"] });
      postMessage({ type: "ready", sampleRate: ayar.sample_rate });
    } else if (data.type === "speak") {
      const cumleler = data.text.replace(/\s+/g, " ").trim().split(/(?<=[.!?…])\s+/).filter(Boolean);
      const parca = []; let modelMs = 0;
      for (const c of cumleler) {
        const f = self.zerre.phonemize(c, sozluk, sozluk.symbols);
        if (f.ids.length < 3 || f.ids.length > ayar.max_tokens) continue;
        const t0 = performance.now(); parca.push(await sentez(f, data.voice ?? 0, data.speed ?? 1)); modelMs += performance.now() - t0;
      }
      if (!parca.length) { postMessage({ type: "error", id: data.id, message: "Metin okunamadı." }); return; }
      const ses = new Float32Array(parca.reduce((s, p) => s + p.length, 0)); let o = 0;
      for (const p of parca) { ses.set(p, o); o += p.length; }
      let tepe = 0; for (let i = 0; i < ses.length; i++) tepe = Math.max(tepe, Math.abs(ses[i]));
      if (tepe > PEAK) for (let i = 0; i < ses.length; i++) ses[i] *= PEAK / tepe;
      postMessage({ type: "done", id: data.id, audio: ses, sampleRate: ayar.sample_rate, modelMs }, [ses.buffer]);
    }
  } catch (e) { postMessage({ type: "error", id: data.id, message: String(e?.message || e) }); }
};
