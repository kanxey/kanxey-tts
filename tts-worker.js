/* KanxeY Voice TTS Studio Web Worker v1.1.2
 * Developed by Krishna Paksha Thapa ('KanxeY') — https://kanxey.com
 * Model: ne_NP-kanxey-medium-q8.onnx (16.14 MB, CC BY-NC 4.0)
 * 100% In-Browser WebAssembly · Zero Trimming / Zero Fade Raw Piper PCM
 */
const ORT_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
const ESPEAK_ESM = "https://cdn.jsdelivr.net/npm/espeak-phonemizer@0.2.0/+esm";
const ESPEAK_DIST = "https://cdn.jsdelivr.net/npm/espeak-phonemizer@0.2.0/dist/";
const CACHE_NAME = "kanxey-tts-q8-v1";

importScripts(ORT_BASE + "ort.wasm.min.js");
ort.env.wasm.wasmPaths = ORT_BASE;
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

let currentModelUrl = null;
let session = null;
let config = null;
let espeakApi = null;
let espeakReady = false;
let espeakVoiceLoaded = null;

const PAUSE_PROFILES = {
  balanced:   { clauseSplit: 260, sentence: 450, para: 680 },
  news:       { clauseSplit: 200, sentence: 350, para: 540 },
  literature: { clauseSplit: 320, sentence: 580, para: 850 }
};

const DEFAULT_CUSTOM_WORDS = {
  "KanxeY": "कान्छे",
  "Kanxey": "कान्छे",
  "WordPress": "वर्डप्रेस",
  "AI": "ए आई",
  "TTS": "टि टि एस"
};

/* =========================================================================
   NEPALI NUMBERS, TIME, CURRENCY & ABBREVIATIONS
   ========================================================================= */
const NEP_DIGITS_MAP = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9"
};

const NUM_0_99 = [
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

function toAsciiDigits(str) {
  return String(str || "").replace(/[०-९]/g, (d) => NEP_DIGITS_MAP[d] || d);
}

function intToNepaliWords(n) {
  if (!Number.isFinite(n) || n < 0) return "";
  n = Math.floor(n);
  if (n < 100) return NUM_0_99[n];
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return rem ? (NUM_0_99[h] + " सय " + NUM_0_99[rem]) : (NUM_0_99[h] + " सय");
  }
  if (n < 100000) {
    const th = Math.floor(n / 1000);
    const rem = n % 1000;
    return rem ? (intToNepaliWords(th) + " हजार " + intToNepaliWords(rem)) : (intToNepaliWords(th) + " हजार");
  }
  if (n < 10000000) {
    const lk = Math.floor(n / 100000);
    const rem = n % 100000;
    return rem ? (intToNepaliWords(lk) + " लाख " + intToNepaliWords(rem)) : (intToNepaliWords(lk) + " लाख");
  }
  if (n < 1000000000) {
    const cr = Math.floor(n / 10000000);
    const rem = n % 10000000;
    return rem ? (intToNepaliWords(cr) + " करोड " + intToNepaliWords(rem)) : (intToNepaliWords(cr) + " करोड");
  }
  return String(n).split("").map((d) => NUM_0_99[Number(d)] || "").join(" ");
}

function numberStringToNepali(raw) {
  const ascii = toAsciiDigits(raw).replace(/,/g, "");
  if (/^\d+\.\d+$/.test(ascii)) {
    const parts = ascii.split(".");
    const intPart = intToNepaliWords(parseInt(parts[0], 10));
    const fracPart = parts[1].split("").map((d) => NUM_0_99[Number(d)] || "").join(" ");
    return intPart + " दशमलव " + fracPart;
  }
  if (/^0\d+$/.test(ascii) || ascii.length > 9) {
    return ascii.split("").map((d) => NUM_0_99[Number(d)] || "").join(" ");
  }
  const n = parseInt(ascii, 10);
  return Number.isNaN(n) ? raw : intToNepaliWords(n);
}

/* =========================================================================
   SMART ENGLISH-TO-DEVANAGARI DICTIONARY + TRANSLITERATOR
   ========================================================================= */
const EN_DICT = {
  "ai": "ए आई", "tts": "टि टि एस", "api": "ए पी आई", "app": "एप", "apps": "एप्स",
  "website": "वेबसाइट", "websites": "वेबसाइटहरू", "web": "वेब", "wordpress": "वर्डप्रेस",
  "plugin": "प्लगइन", "plugins": "प्लगइन्स", "theme": "थिम", "themes": "थिमहरू",
  "blogger": "ब्लगर", "google": "गुगल", "facebook": "फेसबुक", "youtube": "युट्युब",
  "instagram": "इन्स्टाग्राम", "tiktok": "टिकटक", "whatsapp": "ह्वाट्सएप", "twitter": "ट्विटर",
  "linkedin": "लिङ्क्डइन", "telegram": "टेलिग्राम", "viber": "भाइबर", "messenger": "मेसेन्जर",
  "spotify": "स्पोटिफाइ", "netflix": "नेटफ्लिक्स", "amazon": "अमेजन", "meta": "मेटा",
  "apple": "एप्पल", "iphone": "आइफोन", "ipad": "आइप्याड", "android": "एन्ड्रोइड",
  "samsung": "सामसुङ", "microsoft": "माइक्रोसफ्ट", "windows": "विन्डोज", "mac": "म्याक",
  "macbook": "म्याकबुक", "chrome": "क्रोम", "safari": "सफारी", "firefox": "फायरफक्स",
  "browser": "ब्राउजर", "internet": "इन्टरनेट", "online": "अनलाइन", "offline": "अफलाइन",
  "digital": "डिजिटल", "mobile": "मोबाइल", "phone": "फोन", "smartphone": "स्मार्टफोन",
  "computer": "कम्प्युटर", "laptop": "ल्यापटप", "screen": "स्क्रिन", "keyboard": "कीबोर्ड",
  "mouse": "माउस", "video": "भिडियो", "videos": "भिडियोहरू", "audio": "अडियो",
  "photo": "फोटो", "photos": "फोटोहरू", "image": "इमेज", "camera": "क्यामेरा",
  "voice": "भ्वाइस", "player": "प्लेयर", "model": "मोडेल", "server": "सर्भर",
  "hosting": "होस्टिङ", "hostinger": "होस्टिङ्गर", "cloudflare": "क्लाउडफ्लेयर",
  "github": "गिटहब", "huggingface": "हगिङफेस", "python": "पाइथन", "javascript": "जाभास्क्रिप्ट",
  "html": "एच टी एम एल", "css": "सी एस एस", "php": "पी एच पी", "seo": "एस ई ओ",
  "pdf": "पी डी एफ", "sms": "एस एम एस", "wifi": "वाइफाइ", "data": "डाटा", "file": "फाइल",
  "files": "फाइलहरू", "folder": "फोल्डर", "download": "डाउनलोड", "upload": "अपलोड",
  "update": "अपडेट", "updates": "अपडेटहरू", "version": "भर्सन", "software": "सफ्टवेयर",
  "hardware": "हार्डवेयर", "system": "सिस्टम", "network": "नेटवर्क", "cache": "क्यास",
  "code": "कोड", "coding": "कोडिङ", "tech": "टेक", "technology": "टेक्नोलोजी",
  "design": "डिजाइन", "designer": "डिजाइनर", "developer": "डेभलपर", "project": "प्रोजेक्ट",
  "link": "लिङ्क", "click": "क्लिक", "post": "पोस्ट", "posts": "पोस्टहरू", "page": "पेज",
  "blog": "ब्लग", "vlog": "भ्लग", "podcast": "पोडकास्ट", "creator": "क्रिएटर",
  "comment": "कमेन्ट", "share": "सेयर", "like": "लाइक", "subscribe": "सब्स्क्राइब",
  "channel": "च्यानल", "live": "लाइभ", "stream": "स्ट्रिम", "streaming": "स्ट्रिमिङ",
  "email": "इमेल", "gmail": "जीमेल", "account": "अकाउन्ट", "login": "लगइन", "password": "पासवर्ड",
  "security": "सेक्युरिटी", "privacy": "प्राइभेसी", "feature": "फिचर", "features": "फिचरहरू",
  "setting": "सेटिङ", "settings": "सेटिङ्स", "dashboard": "ड्यासबोर्ड", "admin": "एडमिन",
  "user": "युजर", "users": "युजरहरू", "client": "क्लाइन्ट", "clients": "क्लाइन्टहरू",
  "support": "सपोर्ट", "service": "सर्भिस", "services": "सर्भिसहरू", "quality": "क्वालिटी",
  "speed": "स्पिड", "free": "फ्री", "pro": "प्रो", "premium": "प्रिमियम", "plan": "प्लान",
  "price": "प्राइस", "lifetime": "लाइफटाइम", "monthly": "मन्थ्ली", "unlimited": "अनलिमिटेड",
  "license": "लाइसेन्स", "domain": "डोमेन", "cloud": "क्लाउड", "smart": "स्मार्ट",
  "startup": "स्टार्टअप", "freelance": "फ्रीलान्स", "freelancer": "फ्रीलान्सर",
  "gemini": "जेमिनी", "chatgpt": "च्याट जी पी टी", "openai": "ओपन ए आई", "suno": "सुनो",
  "piper": "पाइपर", "onnx": "ओ एन एन एक्स", "wasm": "वाजम", "sakhiya": "सखिया", "kanxey": "कान्छे",
  "nepal": "नेपाल", "nepali": "नेपाली", "kathmandu": "काठमाडौँ", "pokhara": "पोखरा",
  "lalitpur": "ललितपुर", "bhaktapur": "भक्तपुर", "israel": "इजरायल", "jerusalem": "जेरुसेलम",
  "india": "इन्डिया", "china": "चाइना", "america": "अमेरिका", "usa": "यु एस ए", "uk": "यु के",
  "europe": "युरोप", "australia": "अस्ट्रेलिया", "canada": "क्यानाडा", "japan": "जापान",
  "studio": "स्टुडियो", "portal": "पोर्टल", "news": "न्युज", "media": "मिडिया",
  "school": "स्कुल", "college": "कलेज", "university": "युनिभर्सिटी", "research": "रिसर्च",
  "open": "ओपन", "source": "सोर्स", "nonprofit": "ननप्रोफिट", "education": "एजुकेसन",
  "music": "म्युजिक", "film": "फिल्म", "cinema": "सिनेमा", "story": "स्टोरी", "tales": "टेल्स",
  "hello": "हेलो", "welcome": "वेलकम", "thank": "थ्याङ्क", "thanks": "थ्याङ्क्स", "you": "यु",
  "january": "जनवरी", "february": "फेब्रुअरी", "march": "मार्च", "april": "अप्रिल",
  "may": "मे", "june": "जुन", "july": "जुलाई", "august": "अगस्ट",
  "september": "सेप्टेम्बर", "october": "अक्टोबर", "november": "नोभेम्बर", "december": "डिसेम्बर"
};

const LETTER_NAMES_NE = {
  a: "ए", b: "बी", c: "सी", d: "डी", e: "ई", f: "एफ", g: "जी",
  h: "एच", i: "आई", j: "जे", k: "के", l: "एल", m: "एम", n: "एन",
  o: "ओ", p: "पी", q: "क्यु", r: "आर", s: "एस", t: "टी", u: "यु",
  v: "भी", w: "डब्लु", x: "एक्स", y: "वाई", z: "जेड"
};

function englishWordToDevanagari(word) {
  const low = word.toLowerCase();
  if (EN_DICT[low]) return EN_DICT[low];

  if (word.length >= 2 && word.length <= 5 && word === word.toUpperCase() && /[A-Z]/.test(word)) {
    return low.split("").map((c) => LETTER_NAMES_NE[c] || "").filter(Boolean).join(" ");
  }
  if (word.length === 1) return LETTER_NAMES_NE[low] || "";

  let s = low;
  if (s.length > 3 && s.endsWith("e") && !/(ee|ie|ye|le|re)$/.test(s)) {
    s = s.slice(0, -1);
  }

  const consMap = {
    b: "ब", c: "क", d: "ड", f: "फ", g: "ग", h: "ह",
    j: "ज", k: "क", l: "ल", m: "म", n: "न", p: "प",
    q: "क", r: "र", s: "स", t: "ट", v: "भ", w: "व",
    x: "क्स", y: "य", z: "ज"
  };

  const out = [];
  let i = 0;
  const n = s.length;
  let lastWasCons = false;

  const addCons = (dev) => { if (lastWasCons) out.push("्"); out.push(dev); lastWasCons = true; };
  const addVowel = (ind, matra) => { if (lastWasCons) { if (matra) out.push(matra); } else { out.push(ind); } lastWasCons = false; };
  const addSyl = (dev) => { if (lastWasCons) out.push("्"); out.push(dev); lastWasCons = false; };

  while (i < n) {
    const rem = s.slice(i);
    if (rem.startsWith("ation")) { addVowel("ए", "े"); addSyl("सन"); i += 5; continue; }
    if (rem.startsWith("tion"))  { addSyl("सन"); i += 4; continue; }
    if (rem.startsWith("sion"))  { addSyl("जन"); i += 4; continue; }
    if (rem.startsWith("ment") && i > 0) { addSyl("मेन्ट"); i += 4; continue; }
    if (rem.startsWith("ness") && i > 0) { addSyl("नेस"); i += 4; continue; }
    if (rem.startsWith("ight"))  { addVowel("आइ", "ाइ"); addCons("ट"); i += 4; continue; }
    if (rem.startsWith("ough"))  { addVowel("ओ", "ो"); i += 4; continue; }
    if (rem.startsWith("ing") && i >= 2 && i + 3 === n) { addVowel("इ", "ि"); addSyl("ङ"); i += 3; continue; }
    if (rem.startsWith("sch"))   { addCons("स"); addCons("क"); i += 3; continue; }
    if (rem.startsWith("tch"))   { addCons("च"); i += 3; continue; }
    if (rem.startsWith("dge"))   { addCons("ज"); i += 3; continue; }
    if (rem.startsWith("chr"))   { addCons("क"); addCons("र"); i += 3; continue; }

    if (rem.startsWith("ch")) {
      const afterCh = s[i + 2] || "";
      addCons(/[bcdfghjklmnpqrstvwxz]/.test(afterCh) ? "क" : "च");
      i += 2; continue;
    }
    if (rem.startsWith("sh")) { addCons("श"); i += 2; continue; }
    if (rem.startsWith("th")) { addCons("थ"); i += 2; continue; }
    if (rem.startsWith("ph")) { addCons("फ"); i += 2; continue; }
    if (rem.startsWith("wh")) { addCons("व"); i += 2; continue; }
    if (rem.startsWith("ck")) { addCons("क"); i += 2; continue; }
    if (rem.startsWith("ng")) { addCons("ङ"); i += 2; continue; }
    if (rem.startsWith("kn") && i === 0) { addCons("न"); i += 2; continue; }
    if (rem.startsWith("wr") && i === 0) { addCons("र"); i += 2; continue; }
    if (rem.startsWith("qu")) { addCons("क"); addCons("व"); i += 2; continue; }
    if (rem.startsWith("gh")) { if (i === 0) addCons("घ"); i += 2; continue; }

    if (rem.startsWith("ee") || rem.startsWith("ea") || rem.startsWith("ey")) { addVowel("ई", "ी"); i += 2; continue; }
    if (rem.startsWith("oo")) { addVowel("उ", "ु"); i += 2; continue; }
    if (rem.startsWith("ai") || rem.startsWith("ay")) { addVowel("ए", "े"); i += 2; continue; }
    if (rem.startsWith("oa")) { addVowel("ओ", "ो"); i += 2; continue; }
    if (rem.startsWith("ou") || rem.startsWith("ow")) { addVowel("आउ", "ाउ"); i += 2; continue; }
    if (rem.startsWith("oi") || rem.startsWith("oy")) { addVowel("ओइ", "ोइ"); i += 2; continue; }
    if (rem.startsWith("au") || rem.startsWith("aw")) { addVowel("अ", ""); i += 2; continue; }
    if (rem.startsWith("ie")) { addVowel("ई", "ी"); i += 2; continue; }
    if (rem === "er" && i >= 2) { addVowel("अ", ""); addCons("र"); i += 2; continue; }
    if (rem === "up" && i >= 2) { addVowel("अ", ""); addCons("प"); i += 2; continue; }

    const ch = s[i];
    const nxt = s[i + 1] || "";
    if (ch === nxt && consMap[ch]) { i += 1; continue; }
    if (ch === "c") { addCons(/[eiy]/.test(nxt) ? "स" : "क"); i += 1; continue; }
    if (ch === "g" && /[eiy]/.test(nxt) && i > 0) { addCons("ज"); i += 1; continue; }
    if (ch === "y") {
      if (i === 0) addCons("य");
      else if (i === n - 1) addVowel("ई", "ी");
      else addVowel("इ", "ि");
      i += 1; continue;
    }
    if (ch === "a") {
      if (i === 0) addVowel("ए", "े");
      else if (rem.startsWith("ast") || rem.startsWith("ask") || /[rl]/.test(nxt)) addVowel("आ", "ा");
      else addVowel("अ", "");
      i += 1; continue;
    }
    if (ch === "e") { addVowel("ए", "े"); i += 1; continue; }
    if (ch === "i") { addVowel("इ", "ि"); i += 1; continue; }
    if (ch === "o") { addVowel("ओ", "ो"); i += 1; continue; }
    if (ch === "u") { addVowel("उ", "ु"); i += 1; continue; }

    if (consMap[ch]) {
      if (ch === "l" && nxt === "e" && i + 2 === n && lastWasCons) {
        out.push("ल"); lastWasCons = false; i += 2; continue;
      }
      addCons(consMap[ch]); i += 1; continue;
    }
    i += 1;
  }
  return out.join("");
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applyCustomWords(text, customWords) {
  const merged = Object.assign({}, DEFAULT_CUSTOM_WORDS, customWords || {});
  let out = text;
  const entries = Object.entries(merged)
    .filter(([k, v]) => k && v)
    .sort((a, b) => b[0].length - a[0].length);

  for (const [key, val] of entries) {
    if (/^[A-Za-z0-9._\-]+$/.test(key)) {
      const re = new RegExp("\\b" + escapeRegExp(key) + "\\b", "gi");
      out = out.replace(re, val);
    } else {
      out = out.split(key).join(val);
    }
  }
  return out;
}

function normalizeSentenceText(rawText, customWords, englishMode) {
  let t = String(rawText || "").normalize("NFC");
  t = applyCustomWords(t, customWords);

  t = t
    .replace(/वि\.?\s*सं\.?/g, "विक्रम संवत")
    .replace(/ई\.?\s*सं\.?/g, "ईसवी संवत")
    .replace(/ने\.?\s*सं\.?/g, "नेपाल संवत")
    .replace(/डा\./g, "डाक्टर ")
    .replace(/प्रा\./g, "प्राध्यापक ")
    .replace(/नं\./g, "नम्बर ")
    .replace(/कि\.?\s*मी\.?/g, "किलोमिटर")
    .replace(/रू\.?\s*([०-९0-9][०-९0-9,.]*)/g, (_, num) => numberStringToNepali(num) + " रुपैयाँ")
    .replace(/\bRs\.?\s*([०-९0-9][०-९0-9,.]*)/gi, (_, num) => numberStringToNepali(num) + " रुपैयाँ")
    .replace(/\$\s*([०-९0-9][०-९0-9,.]*)/g, (_, num) => numberStringToNepali(num) + " डलर");

  t = t.replace(/([०-९0-9]{1,2})\s*:\s*([०-९0-9]{2})/g, (_, hh, mm) => {
    const hNum = parseInt(toAsciiDigits(hh), 10);
    const mNum = parseInt(toAsciiDigits(mm), 10);
    if (hNum >= 0 && hNum <= 24 && mNum >= 0 && mNum <= 59) {
      if (mNum === 0) return intToNepaliWords(hNum) + " बजे";
      return intToNepaliWords(hNum) + " बजेर " + intToNepaliWords(mNum) + " मिनेट";
    }
    return numberStringToNepali(hh) + " " + numberStringToNepali(mm);
  });

  let prev;
  do {
    prev = t;
    t = t.replace(/([०-९0-9]),([०-९0-9])/g, "$1$2");
  } while (t !== prev);

  t = t
    .replace(/([०-९0-9]+(?:\.[०-९0-9]+)?)\s*%/g, (_, num) => numberStringToNepali(num) + " प्रतिशत")
    .replace(/([०-९0-9]+(?:\.[०-९0-9]+)?)\s*(MB|GB|KB|KM|KG)\b/gi, (_, num, unit) => {
      const u = unit.toUpperCase();
      const map = { MB: "एम बी", GB: "जी बी", KB: "के बी", KM: "किलोमिटर", KG: "किलोग्राम" };
      return numberStringToNepali(num) + " " + (map[u] || u);
    });

  t = t.replace(/[०-९0-9]+(?:\.[०-९0-9]+)?/g, (m) => " " + numberStringToNepali(m) + " ");

  if (englishMode === "skip") {
    t = t.replace(/[A-Za-z]+(?:['’][A-Za-z]+)*/g, " ");
  } else {
    t = t.replace(/[A-Za-z]+(?:['’][A-Za-z]+)*/g, (w) => {
      const cleanW = w.replace(/['’]s$/i, "").replace(/['’]/g, "");
      const dev = englishWordToDevanagari(cleanW);
      return dev ? (" " + dev + " ") : " ";
    });
  }

  t = t
    .replace(/\.{3,}|…/g, ", ")
    .replace(/[:：;]/g, ", ")
    .replace(/\s+[—–-]\s+/g, ", ")
    .replace(/[“”"«»‘’'()\[\]]/g, " ")
    .replace(/,\s*,+/g, ", ")
    .replace(/^\s*,\s*/, "")
    .replace(/[ \t]+/g, " ")
    .trim();

  return t;
}

function splitStudioSentences(text) {
  const cleaned = String(text || "").replace(/\r\n?/g, "\n").trim();
  if (!cleaned) return [];

  const paragraphs = cleaned.split(/\n{2,}/);
  const items = [];

  for (let p = 0; p < paragraphs.length; p++) {
    const para = paragraphs[p].trim();
    if (!para) continue;
    const lines = para.split(/\n+/);

    for (let l = 0; l < lines.length; l++) {
      const line = lines[l].trim();
      if (!line) continue;

      let safeLine = line
        .replace(/\.{2,}/g, "__ELLIPSIS__")
        .replace(/([०-९0-9])\.([०-९0-9])/g, "$1__DOT__$2")
        .replace(/(वि|ई|ने|सं|डा|प्रा|नं|कि|मी|रू|श्री|पृ)\./g, "$1__DOT__")
        .replace(/^\s*([०-९0-9]+)\.\s+/g, "$1__DOT__ ");

      const hasDevanagari = /[\u0900-\u097F]/.test(safeLine);
      const rawSentences = hasDevanagari
        ? (safeLine.match(/[^।?!]+[।?!]*/g) || [safeLine])
        : (safeLine.match(/[^.?!]+[.?!]*/g) || [safeLine]);

      const valid = rawSentences
        .map((s) => s.replace(/__ELLIPSIS__/g, "…").replace(/__DOT__/g, ".").trim())
        .filter((s) => s.length > 0 && /[\u0900-\u097FA-Za-z0-9]/.test(s));

      for (let sIdx = 0; sIdx < valid.length; sIdx++) {
        const isLastInPara = (l === lines.length - 1) && (sIdx === valid.length - 1);
        const isLastOverall = (p === paragraphs.length - 1) && isLastInPara;
        items.push({
          text: valid[sIdx],
          pauseType: isLastOverall ? "none" : (isLastInPara ? "para" : "sentence")
        });
      }
    }
  }
  return items;
}

function splitOnlyIfLong(normalizedSentence) {
  if (normalizedSentence.length <= 165) return [normalizedSentence];
  const parts = normalizedSentence.split(/,\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) return [normalizedSentence];

  const groups = [];
  let acc = "";
  for (let i = 0; i < parts.length; i++) {
    const piece = parts[i];
    if (!acc) acc = piece;
    else if ((acc.length + piece.length + 2) <= 155 || acc.length < 45) acc = acc + ", " + piece;
    else { groups.push(acc); acc = piece; }
  }
  if (acc) {
    if (groups.length > 0 && acc.length < 25) groups[groups.length - 1] += ", " + acc;
    else groups.push(acc);
  }
  return groups;
}

/* =========================================================================
   ESPEAK-NG + CLAUSES TO IDS
   ========================================================================= */
async function initEspeak(voiceLang) {
  if (espeakReady && espeakVoiceLoaded === voiceLang) return true;
  try {
    if (!espeakApi) {
      self.postMessage({ type: "status", text: "नेपाली उच्चारण इन्जिन (eSpeak-NG) तयार हुँदैछ..." });
      const mod = await import(ESPEAK_ESM);
      espeakApi = mod.initialize ? mod : mod.default;
      await espeakApi.initialize(ESPEAK_DIST);
    }
    try { await espeakApi.setVoice(voiceLang); }
    catch (_) { await espeakApi.setVoice("inc/ne"); }
    espeakReady = true;
    espeakVoiceLoaded = voiceLang;
    return true;
  } catch (err) {
    espeakReady = false;
    return false;
  }
}

function clausesToIds(clauses, idMap) {
  const bos = idMap["^"]?.[0] ?? 1;
  const eos = idMap["$"]?.[0] ?? 2;
  const pad = idMap["_"]?.[0] ?? 0;
  const spaceId = idMap[" "]?.[0];
  const ids = [bos, pad];

  const list = Array.isArray(clauses) ? clauses : [{ phonemes: String(clauses || "") }];
  for (let i = 0; i < list.length; i++) {
    const item = list[i] || {};
    const ph = String(item.phonemes || "").normalize("NFD");
    for (const ch of ph) {
      const mapped = idMap[ch];
      if (mapped) {
        for (const id of mapped) ids.push(id);
        ids.push(pad);
      }
    }
    const term = item.terminator;
    if (term && term !== "." && idMap[term]) {
      for (const id of idMap[term]) ids.push(id);
      ids.push(pad);
      if (i < list.length - 1 && spaceId !== undefined) ids.push(spaceId, pad);
    } else if (i < list.length - 1 && spaceId !== undefined) {
      ids.push(spaceId, pad);
    }
  }
  ids.push(eos);
  return ids;
}

const CONSONANTS = {
  "क": "k", "ख": "kʰ", "ग": "ɡ", "घ": "ɡʰ", "ङ": "ŋ",
  "च": "c", "छ": "cʰ", "ज": "ɟ", "झ": "ɟʰ", "ञ": "ɲ",
  "ट": "ʈ", "ठ": "ʈʰ", "ड": "ɖ", "ढ": "ɖʰ", "ण": "ɳ",
  "त": "t", "थ": "tʰ", "द": "d", "ध": "dʰ", "न": "n",
  "प": "p", "फ": "pʰ", "ब": "b", "भ": "bʰ", "म": "m",
  "य": "j", "र": "ɾ", "ल": "l", "व": "w",
  "श": "ʃ", "ष": "ʂ", "स": "s", "ह": "h"
};
const VOWELS = {
  "अ": "ʌ", "आ": "aː", "इ": "ɪ", "ई": "iː", "उ": "u", "ऊ": "uː",
  "ऋ": "ɾɪ", "ए": "eː", "ऐ": "ɛː", "ओ": "oː", "औ": "ɔː"
};
const MATRAS = {
  "ा": "aː", "ि": "ɪ", "ी": "iː", "ु": "u", "ू": "uː",
  "ृ": "ɾɪ", "े": "eː", "ै": "ɛː", "ो": "oː", "ौ": "ɔː"
};

function fallbackNepaliToIpa(sentence) {
  const tokens = sentence.normalize("NFC").replace(/[।॥]/g, " ").match(/[\u0900-\u097F]+|[,?!]/g) || [];
  const parts = [];
  for (const tok of tokens) {
    if (/^[,?!]$/.test(tok)) { if (parts.length) parts[parts.length - 1] += tok; continue; }
    const chars = Array.from(tok.replace(/[\u200c\u200d़]/g, ""));
    let out = "ˈ", syl = 0, afterHal = false;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (VOWELS[ch]) { out += VOWELS[ch]; syl++; afterHal = false; continue; }
      if (ch === "ँ") { out += "̃"; continue; }
      if (ch === "ं") { out += "n"; continue; }
      if (ch === "ः") { out += "h"; continue; }
      if (ch === "्" || MATRAS[ch]) continue;
      let cons = CONSONANTS[ch];
      if (ch === "क" && chars[i + 1] === "्" && chars[i + 2] === "ष") { cons = "kʂ"; i += 2; }
      else if (ch === "ज" && chars[i + 1] === "्" && chars[i + 2] === "ञ") { cons = "ɡʲ"; i += 2; }
      if (!cons) continue;
      if (cons === "ɾ" && (i === 0 || afterHal || chars[i + 1] === "्")) cons = "r";
      out += cons;
      const next = chars[i + 1];
      if (next === "्") { i++; afterHal = true; continue; }
      if (next && MATRAS[next]) { out += MATRAS[next]; i++; syl++; afterHal = false; continue; }
      const more = chars.slice(i + 1).some((c) => CONSONANTS[c] || VOWELS[c]);
      if (more || afterHal || syl === 0) { out += syl === 0 ? "ʌ" : "ə"; syl++; }
      afterHal = false;
    }
    parts.push(out);
  }
  return parts.join(" ");
}

/* =========================================================================
   MODEL LOADING, FRESH CONFIG & CACHE API
   ========================================================================= */
async function fetchFreshConfig(url) {
  let cache = null;
  try {
    if (typeof caches !== "undefined") cache = await caches.open(CACHE_NAME);
  } catch (_) {}

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (res.ok) {
      const text = await res.text();
      const parsed = JSON.parse(text);
      try {
        if (cache) {
          await cache.put(url, new Response(text, { headers: { "Content-Type": "application/json; charset=utf-8" } }));
        }
      } catch (_) {}
      return parsed;
    }
  } catch (_) {}

  if (cache) {
    const cached = await cache.match(url);
    if (cached) return JSON.parse(await cached.text());
  }
  throw new Error("कन्फिग फाइल लोड हुन सकेन।");
}

async function fetchWithCache(url, onProgress) {
  let cache = null;
  try {
    if (typeof caches !== "undefined") {
      cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        onProgress?.(100, true);
        return new Uint8Array(await cached.arrayBuffer());
      }
    }
  } catch (_) {}

  const res = await fetch(url);
  if (!res.ok) throw new Error("मोडल डाउनलोड असफल (" + res.status + ")");

  const total = Number(res.headers.get("content-length") || 0);
  const reader = res.body ? res.body.getReader() : null;
  let full;

  if (reader) {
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
    full = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) { full.set(chunk, offset); offset += chunk.length; }
    onProgress?.(100, false, loaded, total || loaded);
  } else {
    full = new Uint8Array(await res.arrayBuffer());
    onProgress?.(100, false, full.length, full.length);
  }

  try {
    if (cache) {
      await cache.put(url, new Response(full.slice().buffer, { headers: { "Content-Type": "application/octet-stream" } }));
    }
  } catch (_) {}

  return full;
}

async function loadModel(modelUrl, configUrl) {
  if (session && currentModelUrl === modelUrl && config) return;

  self.postMessage({ type: "status", text: "कन्फिग फाइल लोड हुँदैछ..." });
  config = await fetchFreshConfig(configUrl);

  self.postMessage({ type: "status", text: "आवाज मोडेल लोड हुँदैछ (16.1 MB)..." });
  const modelBytes = await fetchWithCache(modelUrl, (pct, fromCache, loaded, total) => {
    self.postMessage({
      type: "progress",
      pct,
      fromCache,
      loadedMB: loaded ? (loaded / 1048576).toFixed(1) : null,
      totalMB: total ? (total / 1048576).toFixed(1) : null,
    });
  });

  self.postMessage({ type: "status", text: "WebAssembly अडियो इन्जिन तयार हुँदैछ..." });
  if (session) {
    try { await session.release(); } catch (_) {}
    session = null;
  }
  session = await ort.InferenceSession.create(modelBytes, { executionProviders: ["wasm"] });
  currentModelUrl = modelUrl;
}

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };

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
      if (typeof caches === "undefined") {
        self.postMessage({ type: "cache-status", count: 0 });
        return;
      }
      const cache = await caches.open(CACHE_NAME);
      const keys = await cache.keys();
      self.postMessage({ type: "cache-status", count: keys.length });
      return;
    }

    if (msg.type === "clear-cache") {
      if (typeof caches !== "undefined") await caches.delete(CACHE_NAME);
      if (session) {
        try { await session.release(); } catch (_) {}
        session = null;
        currentModelUrl = null;
        config = null;
      }
      self.postMessage({ type: "cache-cleared" });
      return;
    }

    if (msg.type === "speak") {
      const t0 = performance.now();
      await loadModel(msg.modelUrl, msg.configUrl);

      const voiceLang = config.espeak?.voice || "ne";
      const usingEspeak = await initEspeak(voiceLang);

      const sentenceItems = splitStudioSentences(msg.text);
      if (!sentenceItems.length) throw new Error("सुन्नको लागि नेपाली पाठ लेख्नुहोस्।");

      const sampleRate = config.audio?.sample_rate || 22050;
      const noiseScale = config.inference?.noise_scale ?? 0.667;
      const noiseW = config.inference?.noise_w ?? 0.65;
      const baseLengthScale = Number(config.inference?.length_scale) || 1.12;
      const speed = Number(msg.speed) || 1.0;
      const lengthScale = baseLengthScale / speed;
      const profile = PAUSE_PROFILES[msg.pauseProfile] || PAUSE_PROFILES.balanced;
      const englishMode = msg.englishMode || "transliterate";
      const pcmParts = [];

      for (let i = 0; i < sentenceItems.length; i++) {
        self.postMessage({
          type: "status",
          text: `${usingEspeak ? "eSpeak-NG" : "बेसिक"} इन्जिनबाट आवाज बन्दैछ (${i + 1}/${sentenceItems.length})...`,
        });

        const normalized = normalizeSentenceText(sentenceItems[i].text, msg.customWords, englishMode);
        if (!normalized) continue;

        const segments = splitOnlyIfLong(normalized);
        for (let j = 0; j < segments.length; j++) {
          let ids;
          if (usingEspeak) {
            const clauses = await Promise.resolve(espeakApi.getPhonemes(segments[j]));
            ids = clausesToIds(clauses, config.phoneme_id_map);
          } else {
            const ipa = fallbackNepaliToIpa(segments[j]);
            ids = clausesToIds([{ phonemes: ipa }], config.phoneme_id_map);
          }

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

          if (j < segments.length - 1) {
            const midSilence = Math.floor((sampleRate * profile.clauseSplit) / 1000);
            if (midSilence > 0) pcmParts.push(new Float32Array(midSilence));
          }
        }

        if (sentenceItems[i].pauseType !== "none") {
          const endMs = sentenceItems[i].pauseType === "para" ? profile.para : profile.sentence;
          const endSilence = Math.floor((sampleRate * endMs) / 1000);
          if (endSilence > 0) pcmParts.push(new Float32Array(endSilence));
        }
      }

      if (!pcmParts.length) {
        throw new Error("यो पाठबाट आवाज बनाउन सकिएन, कृपया नेपाली अक्षरमा लेख्नुहोस्।");
      }

      const totalLen = pcmParts.reduce((sum, a) => sum + a.length, 0);
      const merged = new Float32Array(totalLen);
      let pos = 0;
      for (const part of pcmParts) { merged.set(part, pos); pos += part.length; }

      const wavBuffer = encodeWav(merged, sampleRate);
      const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
      const duration = (merged.length / sampleRate).toFixed(1);
      self.postMessage({
        type: "audio",
        wavBuffer,
        elapsed,
        duration,
        sampleRate,
        engine: usingEspeak ? "eSpeak-NG" : "Fallback",
        baseLengthScale
      }, [wavBuffer]);
    }
  } catch (err) {
    self.postMessage({ type: "error", message: err?.message || String(err) });
  }
};
