const ORT_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
const CACHE_NAME = "kanxey-tts-q8-v1";

importScripts(ORT_BASE + "ort.wasm.min.js");
ort.env.wasm.wasmPaths = ORT_BASE;
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

let currentModelUrl = null;
let session = null;
let config = null;

const CONSONANTS = {
  "क": "k", "ख": "kʰ", "ग": "ɡ", "घ": "ɡʰ", "ङ": "ŋ",
  "च": "c", "छ": "cʰ", "ज": "ɟ", "झ": "ɟʰ", "ञ": "ɲ",
  "ट": "ʈ", "ठ": "ʈʰ", "ड": "ɖ", "ढ": "ɖʰ", "ण": "ɳ",
  "त": "t", "थ": "tʰ", "द": "d", "ध": "dʰ", "न": "n",
  "प": "p", "फ": "pʰ", "ब": "b", "भ": "bʰ", "म": "m",
  "य": "j", "र": "ɾ", "ल": "l", "व": "w",
  "श": "ʃ", "ष": "ʂ", "स": "s", "ह": "h",
  "क़": "k", "ख़": "kʰ", "ग़": "ɡ", "ज़": "ɟ", "ड़": "ɖ", "ढ़": "ɖʰ", "फ़": "pʰ"
};

const VOWELS = {
  "अ": "ʌ", "आ": "aː", "इ": "ɪ", "ई": "iː", "उ": "u", "ऊ": "uː",
  "ऋ": "ɾɪ", "ए": "eː", "ऐ": "əɪ", "ओ": "oː", "औ": "əʊ"
};

const MATRAS = {
  "ा": "aː", "ि": "ɪ", "ी": "iː", "ु": "u", "ू": "uː",
  "ृ": "ɾɪ", "े": "eː", "ै": "əɪ", "ो": "oː", "ौ": "əʊ"
};

const KEEP_FINAL_SCHWA = new Set([
  "अब", "तब", "जब", "सब", "आज", "तर", "पर", "पनि", "अनि", "भने", "छैन",
  "होइन", "थिएन", "गर्न", "भन्न", "सुन्न", "बन्न", "खान", "जान", "आउन",
  "पर्छ", "गर्छ", "हुन्छ", "सक्छ", "लाग्छ", "भन्छ", "राख्छ", "बस्छ",
  "पर्दछ", "गर्दछ", "हुँदछ", "सक्दछ", "नभए", "तथा", "अथवा"
]);

const SUFFIXES = [
  "द्वारा", "बाहिर", "भित्र", "माथि", "लाई", "बाट", "हरू", "हरु",
  "सँग", "संग", "तिर", "तल", "को", "का", "की", "मा", "ले"
];

const NEP_DIGITS = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9"
};

const NUM_WORDS = [
  "शून्य", "एक", "दुई", "तीन", "चार", "पाँच", "छ", "सात", "आठ", "नौ",
  "दस", "एघार", "बाह्र", "तेह्र", "चौध", "पन्ध्र", "सोह्र", "सत्र", "अठार", "उन्नाइस",
  "बीस", "एक्काइस", "बाइस", "तेइस", "चौबिस", "पच्चिस", "छब्बिस", "सत्ताइस", "अठ्ठाइस", "उनन्तिस",
  "तीस", "एकतिस", "बत्तिस", "तेत्तिस", "चौँतिस", "पैँतिस", "छत्तिस", "सैँतिस", "अठतिस", "उनन्चालिस",
  "चालिस", "एकचालिस", "बयालिस", "त्रिचालिस", "चवालिस", "पैँतालिस", "छयालिस", "सतचालिस", "अठचालिस", "उनन्चास",
  "पचास", "एकाउन्न", "बाउन्न", "त्रिपन्न", "चवन्न", "पचपन्न", "छपन्न", "सन्ताउन्न", "अन्ठाउन्न", "उनन्साठी",
  "साठी", "एकसट्ठी", "बयसट्ठी", "त्रिसट्ठी", "चौसट्ठी", "पैँसट्ठी", "छयसट्ठी", "सतसट्ठी", "अठसट्ठी", "उनन्सत्तरी",
  "सत्तरी", "एकहत्तर", "बहत्तर", "त्रिहत्तर", "चौहत्तर", "पचहत्तर", "छयहत्तर", "सतहत्तर", "अठहत्तर", "उनासी",
  "असी", "एकासी", "बयासी", "त्रियासी", "चौरासी", "पचासी", "छयासी", "सतासी", "अठासी", "उनान्नब्बे",
  "नब्बे", "एकान्नब्बे", "बयान्नब्बे", "त्रियान्नब्बे", "चौरान्नब्बे", "पन्चान्नब्बे", "छयान्नब्बे", "सन्तान्नब्बे", "अन्ठान्नब्बे", "उनान्सय"
];

function numberToNepali(raw) {
  const ascii = raw.replace(/[०-९]/g, (d) => NEP_DIGITS[d]);
  const n = parseInt(ascii, 10);
  if (Number.isNaN(n)) return raw;
  if (n < 100) return NUM_WORDS[n];
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return rem ? `${NUM_WORDS[h]} सय ${NUM_WORDS[rem]}` : `${NUM_WORDS[h]} सय`;
  }
  if (n < 100000) {
    const th = Math.floor(n / 1000);
    const rem = n % 1000;
    return rem ? `${numberToNepali(String(th))} हजार ${numberToNepali(String(rem))}` : `${numberToNepali(String(th))} हजार`;
  }
  return ascii.split("").map((d) => NUM_WORDS[Number(d)] || "").join(" ");
}

function anusvaraForNext(nextCh) {
  if (!nextCh) return "̃";
  if ("कखगघङ".includes(nextCh)) return "ŋ";
  if ("चछजझञ".includes(nextCh)) return "ɲ";
  if ("टठडढण".includes(nextCh)) return "ɳ";
  if ("पफबभम".includes(nextCh)) return "m";
  return "n";
}

function devanagariPartToIpa(word, isSuffix) {
  const chars = Array.from(word.replace(/[\u200c\u200d़]/g, ""));
  const consonantCount = chars.filter((c) => CONSONANTS[c]).length;
  const keepFinal = KEEP_FINAL_SCHWA.has(word);
  let out = "";
  let syllableIdx = 0;
  let afterHalanta = false;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    if (VOWELS[ch]) {
      out += VOWELS[ch];
      syllableIdx++;
      afterHalanta = false;
      continue;
    }

    if (ch === "ँ") {
      out += "̃";
      continue;
    }
    if (ch === "ं") {
      out += anusvaraForNext(chars[i + 1]);
      continue;
    }
    if (ch === "ः") {
      out += "h";
      continue;
    }
    if (ch === "्" || MATRAS[ch]) continue;

    let cons = CONSONANTS[ch];
    let isSpecialConjunct = false;
    if (ch === "क" && chars[i + 1] === "्" && chars[i + 2] === "ष") {
      cons = "kʂ";
      i += 2;
      isSpecialConjunct = true;
    } else if (ch === "ज" && chars[i + 1] === "्" && chars[i + 2] === "ञ") {
      cons = "ɡj";
      i += 2;
      isSpecialConjunct = true;
    }

    if (!cons) continue;

    if (cons === "ɾ" && (i === 0 || afterHalanta || chars[i + 1] === "्")) {
      cons = "r";
    }

    out += cons;
    const next = chars[i + 1];

    if (next === "्") {
      i++;
      afterHalanta = true;
      continue;
    }

    if (next && MATRAS[next]) {
      out += MATRAS[next];
      i++;
      syllableIdx++;
      afterHalanta = false;
      continue;
    }

    const hasMoreLetters = chars.slice(i + 1).some((c) => CONSONANTS[c] || VOWELS[c]);
    const followedByModifier = next === "ँ" || next === "ं" || next === "ः";

    if (!hasMoreLetters) {
      if (followedByModifier || consonantCount === 1 || afterHalanta || isSpecialConjunct || keepFinal || isSuffix) {
        out += syllableIdx === 0 ? "ʌ" : "ə";
        syllableIdx++;
      }
    } else {
      out += syllableIdx === 0 ? "ʌ" : "ə";
      syllableIdx++;
    }
    afterHalanta = false;
  }

  return out;
}

function devanagariWordToIpa(word) {
  const clean = word.normalize("NFC").replace(/[\u200c\u200d]/g, "");
  if (!clean) return "";

  if (!KEEP_FINAL_SCHWA.has(clean)) {
    for (const suf of SUFFIXES) {
      if (clean.endsWith(suf) && clean.length > suf.length + 1) {
        const stem = clean.slice(0, -suf.length);
        const stemCons = Array.from(stem).filter((c) => CONSONANTS[c]).length;
        if (stemCons >= 2) {
          return "ˈ" + devanagariPartToIpa(stem, false) + devanagariPartToIpa(suf, true);
        }
      }
    }
  }
  return "ˈ" + devanagariPartToIpa(clean, false);
}

function latinWordToIpa(word) {
  const map = {
    a: "ʌ", b: "b", c: "k", d: "d", e: "e", f: "pʰ", g: "ɡ", h: "h",
    i: "ɪ", j: "ɟ", k: "k", l: "l", m: "m", n: "n", o: "o", p: "p",
    q: "k", r: "ɾ", s: "s", t: "t", u: "u", v: "w", w: "w", x: "ks", y: "j", z: "ɟ"
  };
  return "ˈ" + Array.from(word.toLowerCase()).map((c) => map[c] || "").join("");
}

function nepaliToIpa(sentence) {
  const expanded = sentence
    .normalize("NFC")
    .replace(/[०-९0-9]+/g, (m) => ` ${numberToNepali(m)} `)
    .replace(/[।॥]/g, " ")
    .replace(/[;:—–]/g, ", ");

  const tokens = expanded.match(/[\u0900-\u097F]+|[A-Za-z]+|[,?!]/g) || [];
  const parts = [];

  for (const tok of tokens) {
    if (/^[,?!]$/.test(tok)) {
      if (parts.length) parts[parts.length - 1] += tok;
    } else if (/^[\u0900-\u097F]+$/.test(tok)) {
      const ipa = devanagariWordToIpa(tok);
      if (ipa) parts.push(ipa);
    } else {
      const ipa = latinWordToIpa(tok);
      if (ipa) parts.push(ipa);
    }
  }
  return parts.join(" ");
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

function phonemesToIds(ipaText, idMap) {
  const bos = idMap["^"]?.[0] ?? 1;
  const eos = idMap["$"]?.[0] ?? 2;
  const pad = idMap["_"]?.[0] ?? 0;
  const ids = [bos, pad];

  for (const ch of ipaText) {
    const mapped = idMap[ch];
    if (mapped) {
      for (const id of mapped) ids.push(id);
      ids.push(pad);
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

      const sentences = splitNepaliText(msg.text);
      if (!sentences.length) throw new Error("सुन्नको लागि नेपाली पाठ लेख्नुहोस्।");

      const sampleRate = config.audio?.sample_rate || 22050;
      const noiseScale = config.inference?.noise_scale ?? 0.667;
      const noiseW = config.inference?.noise_w ?? 0.8;
      const lengthScale = 1.0 / (msg.speed || 1.0);
      const pauseSamples = new Float32Array(Math.floor(sampleRate * 0.22));
      const pcmParts = [];

      for (let i = 0; i < sentences.length; i++) {
        self.postMessage({
          type: "status",
          text: `आवाज बन्दैछ (${i + 1}/${sentences.length})...`,
        });

        const ipa = nepaliToIpa(sentences[i]);
        const ids = phonemesToIds(ipa, config.phoneme_id_map);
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

      if (!pcmParts.length) {
        throw new Error("यो पाठबाट आवाज बनाउन सकिएन, कृपया नेपाली अक्षरमा लेख्नुहोस्।");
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
