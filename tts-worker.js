const ORT_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
const CACHE_NAME = "kanxey-tts-q8-v1";

importScripts(ORT_BASE + "ort.wasm.min.js");
ort.env.wasm.wasmPaths = ORT_BASE;
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

let currentModelUrl = null;
let session = null;
let config = null;
let phonemizeFn = null;

async function getPhonemizer() {
  if (!phonemizeFn) {
    const mod = await import("https://cdn.jsdelivr.net/npm/phonemizer@1.2.1/+esm");
    phonemizeFn = mod.phonemize;
  }
  return phonemizeFn;
}

async function fetchWithCache(url, onProgress) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(url);
  if (cached) {
    onProgress?.(100, true);
    return new Uint8Array(await cached.arrayBuffer());
  }

  const res = await fetch(url);
  if (!res.ok) throw new Error(`फाइल लोड हुन सकेन (${res.status}): ${url}`);

  const total = Number(res.headers.get("content-length") || 0);
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (total > 0) {
      onProgress?.(Math.min(99, Math.round((loaded / total) * 100)), false, loaded, total);
    }
  }

  const full = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    full.set(chunk, offset);
    offset += chunk.length;
  }

  await cache.put(
    url,
    new Response(full.slice().buffer, {
      headers: { "Content-Type": "application/octet-stream" },
    })
  );
  onProgress?.(100, false, loaded, total || loaded);
  return full;
}

async function loadModel(modelUrl, configUrl) {
  if (session && currentModelUrl === modelUrl) return;

  self.postMessage({ type: "status", text: "कन्फिग फाइल लोड हुँदैछ..." });
  const cfgBytes = await fetchWithCache(configUrl);
  config = JSON.parse(new TextDecoder().decode(cfgBytes));

  self.postMessage({ type: "status", text: "आवाज मोडेल लोड हुँदैछ..." });
  const modelBytes = await fetchWithCache(modelUrl, (pct, fromCache, loaded, total) => {
    self.postMessage({
      type: "progress",
      pct,
      fromCache,
      loadedMB: loaded ? (loaded / 1048576).toFixed(1) : null,
      totalMB: total ? (total / 1048576).toFixed(1) : null,
    });
  });

  self.postMessage({ type: "status", text: "अडियो इन्जिन तयार हुँदैछ..." });
  if (session) {
    await session.release?.();
    session = null;
  }
  session = await ort.InferenceSession.create(modelBytes, {
    executionProviders: ["wasm"],
  });
  currentModelUrl = modelUrl;
}

function splitNepaliText(text) {
  const cleaned = text.replace(/\r/g, "\n").trim();
  if (!cleaned) return [];
  const raw = cleaned.match(/[^।?!\n]+[।?!\n]*/g) || [cleaned];
  return raw
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((s) => {
      if (s.length <= 220) return [s];
      return (s.match(/[^,;:]+[,;:]*/g) || [s]).map((p) => p.trim()).filter(Boolean);
    });
}

function phonemesToIds(ipaList, idMap) {
  const bos = idMap["^"]?.[0] ?? 1;
  const eos = idMap["$"]?.[0] ?? 2;
  const pad = idMap["_"]?.[0] ?? 0;
  const ids = [bos, pad];

  for (let i = 0; i < ipaList.length; i++) {
    const normalized = String(ipaList[i] || "").normalize("NFD");
    for (const ch of normalized) {
      const mapped = idMap[ch];
      if (mapped) {
        for (const id of mapped) ids.push(id);
        ids.push(pad);
      }
    }
    if (i < ipaList.length - 1 && idMap[","]) {
      ids.push(idMap[","][0], pad);
    }
  }
  ids.push(eos);
  return ids;
}

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buffer;
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === "cache-status") {
      const cache = await caches.open(CACHE_NAME);
      const keys = await cache.keys();
      self.postMessage({ type: "cache-status", count: keys.length });
      return;
    }

    if (msg.type === "clear-cache") {
      await caches.delete(CACHE_NAME);
      if (session) {
        await session.release?.();
        session = null;
        currentModelUrl = null;
      }
      self.postMessage({ type: "cache-cleared" });
      return;
    }

    if (msg.type === "speak") {
      const t0 = performance.now();
      await loadModel(msg.modelUrl, msg.configUrl);
      const phonemize = await getPhonemizer();

      const sentences = splitNepaliText(msg.text);
      if (!sentences.length) throw new Error("सुन्नको लागि नेपाली पाठ लेख्नुहोस्।");

      const sampleRate = config.audio?.sample_rate || 22050;
      const noiseScale = config.inference?.noise_scale ?? 0.667;
      const noiseW = config.inference?.noise_w ?? 0.8;
      const lengthScale = 1.0 / (msg.speed || 1.0);
      const voiceLang = config.espeak?.voice || "ne";
      const pauseSamples = new Float32Array(Math.floor(sampleRate * 0.22));
      const pcmParts = [];

      for (let i = 0; i < sentences.length; i++) {
        self.postMessage({
          type: "status",
          text: `आवाज बन्दैछ (${i + 1}/${sentences.length})...`,
        });

        const rawIpa = await phonemize(sentences[i], voiceLang);
        const ipaList = Array.isArray(rawIpa) ? rawIpa : [String(rawIpa || "")];
        const ids = phonemesToIds(ipaList, config.phoneme_id_map);
        if (ids.length <= 3) continue;

        const feeds = {
          input: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
          input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
          scales: new ort.Tensor("float32", new Float32Array([noiseScale, lengthScale, noiseW]), [3]),
        };
        if (session.inputNames.includes("sid")) {
          feeds.sid = new ort.Tensor("int64", BigInt64Array.from([0n]), [1]);
        }

        const outputs = await session.run(feeds);
        const audioTensor = outputs[session.outputNames[0]];
        pcmParts.push(new Float32Array(audioTensor.data));
        if (i < sentences.length - 1) pcmParts.push(pauseSamples);
      }

      const totalLen = pcmParts.reduce((sum, a) => sum + a.length, 0);
      const merged = new Float32Array(totalLen);
      let pos = 0;
      for (const part of pcmParts) {
        merged.set(part, pos);
        pos += part.length;
      }

      const wavBuffer = encodeWav(merged, sampleRate);
      const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
      const duration = (merged.length / sampleRate).toFixed(1);
      self.postMessage({ type: "audio", wavBuffer, elapsed, duration }, [wavBuffer]);
    }
  } catch (err) {
    self.postMessage({ type: "error", message: err?.message || String(err) });
  }
};
