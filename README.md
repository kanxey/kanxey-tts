---
title: KanxeY Nepali TTS
emoji: 🎙️
colorFrom: blue
colorTo: red
sdk: static
pinned: false
license: cc-by-nc-4.0
short_description: Browser-based Nepali Neural Text-to-Speech Studio by KanxeY
---

# KanxeY Voice · Nepali AI Text-to-Speech Studio & WordPress Plugin

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC%20BY--NC%204.0-FFE14D?style=for-the-badge&logoColor=black)](./LICENSE)
[![Model Size](https://img.shields.io/badge/ONNX%20Q8-16.14%20MB-7CE8A8?style=for-the-badge)](https://huggingface.co/Kanxey/kanxey-nepali-tts)
[![Live Studio](https://img.shields.io/badge/Live%20Studio-Try%20Now-FF4D2E?style=for-the-badge)](https://kanxey.github.io/kanxey-tts/)
[![Developer](https://img.shields.io/badge/Developer-kanxey.com-7DD3FC?style=for-the-badge)](https://kanxey.com)

> **100% browser-based Nepali AI Text-to-Speech (TTS) powered by the original voice of Krishna Paksha Thapa ('KanxeY') — zero server cost, instant caching, and WordPress plugin included.**

- **Live Web Studio:** [https://kanxey.github.io/kanxey-tts/](https://kanxey.github.io/kanxey-tts/)
- **Hugging Face Model:** [https://huggingface.co/Kanxey/kanxey-nepali-tts](https://huggingface.co/Kanxey/kanxey-nepali-tts)
- **WordPress Plugin (v1.1.3):** [`downloads/kanxey-voice-tts-v1.1.3.zip`](./downloads/kanxey-voice-tts-v1.1.3.zip)
- **Developer:** **Krishna Paksha Thapa ('KanxeY')** — [https://kanxey.com](https://kanxey.com)

---

## English Documentation

### Overview & Voice Authenticity
**KanxeY Voice** brings clear, natural Nepali speech synthesis directly into any modern web browser via **WebAssembly** (`onnxruntime-web` + `espeak-phonemizer`).

- **Original Voice:** Trained exclusively on the **original recorded Nepali voice of Krishna Paksha Thapa ('KanxeY')** using the Piper VITS medium architecture and quantized to a lightweight **16.14 MB per-channel INT8 (`Q8`) ONNX** model.
- **Ongoing Refinement:** This voice model is actively developed and will continue to be refined with expanded Nepali datasets, richer natural intonation, and cleaner cadence in upcoming updates.
- **100% Privacy & Zero Server Load:** All synthesis runs locally on the reader's device. Text never leaves the browser, and the 16.14 MB model is downloaded only once and cached for instant future playback.

### WordPress Plugin (`kanxey-voice-tts` v1.1.3)
Add an attractive Nepali AI audio player above every WordPress post in under a minute:
1. Download [`downloads/kanxey-voice-tts-v1.1.3.zip`](./downloads/kanxey-voice-tts-v1.1.3.zip).
2. In your WordPress dashboard, go to **Plugins → Add New Plugin → Upload Plugin**, upload the ZIP file, and click **Install Now → Activate**.
3. Open **Settings → KanxeY Voice TTS** to pick from 3 built-in styles (**Modern Clean**, **Neo-Brutalism**, **Vintage Parchment**), adjust accent color, pause profile, and custom pronunciation rules.
4. Purge your site cache (LiteSpeed Cache / WP Rocket) and test any Nepali post in an Incognito window.
5. Optional shortcode for manual placement: `[kanxey_voice_player]`.

### Model Specifications
| Property | Details |
| :--- | :--- |
| **Model File** | `ne_NP-kanxey-medium-q8.onnx` (`16.14 MB`) |
| **Config File** | `ne_NP-kanxey-medium-q8.onnx.json` |
| **Sample Rate** | 22,050 Hz (Mono WAV) |
| **Architecture** | Piper VITS Medium · Browser-safe Per-Channel INT8 (`DequantizeLinear`) |
| **Phonemizer** | `eSpeak-NG` (`ne`) via WebAssembly |
| **Voice Donor & Developer** | Krishna Paksha Thapa ('KanxeY') — [kanxey.com](https://kanxey.com) |

### License & Mandatory Attribution Policy (`CC BY-NC 4.0`)
This project and voice model are released under **Creative Commons Attribution-NonCommercial 4.0 International (`CC BY-NC 4.0`)**:

- **Free for Non-Commercial Use:** 100% free for personal use, schools, colleges, universities, students, academic research institutions, NGOs, and non-profit social organizations.
- **Mandatory Non-Removable Attribution Link:** Any website, WordPress blog, app, or derivative project using KanxeY Voice **must display clear attribution to Krishna Paksha Thapa ('KanxeY') with an active, clickable, non-removable link to [https://kanxey.com](https://kanxey.com)**. Removing, hiding, or altering the attribution credit/link is strictly prohibited.
- **Commercial Licensing:** Commercial news portals, for-profit businesses, SaaS platforms, or paid applications require prior written permission / commercial licensing via [https://kanxey.com](https://kanxey.com).
- **Voice Rights & Ethics:** Impersonation, deceptive audio generation, unauthorized cloning, or reselling of model weights is strictly prohibited.

---

## नेपाली डकुमेन्टेसन (Nepali Documentation)

### परिचय र मौलिक स्वर
**KanxeY Voice** पूर्ण रूपमा ब्राउजरभित्रै (WebAssembly) चल्ने नेपाली एआई टेक्स्ट–टु–स्पिच (TTS) स्टुडियो तथा WordPress प्लगइन हो। यसलाई **कृष्णपक्ष थापा 'KanxeY'** ([kanxey.com](https://kanxey.com)) ले विकास गर्नुभएको हो।

- **मौलिक नेपाली स्वर:** यस मोडलमा प्रयोग भएको आवाज **कृष्णपक्ष थापाकै आफ्नै मौलिक स्वर** हो। ६०.५७ MB को मूल Piper VITS मोडललाई गुणस्तर नबिग्रिने गरी **१६.१४ MB (Q8 ONNX)** मा कम्प्रेस गरिएको छ।
- **निरन्तर परिमार्जन:** यो भ्वाइस मोडललाई आगामी दिनहरूमा अझ धेरै नेपाली डाटासेट, स्वाभाविक लय र उच्चारण शुद्धतासहित निरन्तर परिमार्जन गर्दै लगिनेछ।
- **शून्य सर्भर खर्च र गोपनीयता:** पाठ कुनै बाहिरी सर्भरमा नपठाई प्रयोगकर्ताकै डिभाइसमा अडियो बन्छ। पहिलो पटक मात्र १६.१४ MB डाउनलोड भएर ब्राउजर क्यासमा बस्छ, त्यसपछि सधैँ तुरुन्तै बज्छ।

### WordPress प्लगइन इन्स्टलेसन गाइड (`v1.1.3`)
1. यस रिपोजिटरीबाट [`downloads/kanxey-voice-tts-v1.1.3.zip`](./downloads/kanxey-voice-tts-v1.1.3.zip) डाउनलोड गर्नुहोस्।
2. WordPress ड्यासबोर्डको **Plugins → Add New Plugin → Upload Plugin** मा गई ZIP फाइल अपलोड गरी **Activate** गर्नुहोस्।
3. **Settings → KanxeY Voice TTS** बाट डिजाइन शैली (*आधुनिक सफा*, *नियो–ब्रुटालिजम*, वा *साहित्यिक कागज*), मुख्य रङ, पज शैली र विशेष शब्दको उच्चारण सूची मिलाउनुहोस्।
4. साइटको क्यास (LiteSpeed Cache आदि) **Purge All** गरी Incognito विन्डोमा कुनै नेपाली पोस्ट खोलेर परीक्षण गर्नुहोस्।
5. चाहेको ठाउँमा म्यानुअल रूपमा राख्न `[kanxey_voice_player]` सर्टकोड प्रयोग गर्न सकिन्छ।

### निःशुल्क प्रयोग, लाइसेन्स र अनिवार्य लिङ्क नीति (`CC BY-NC 4.0`)
- **निःशुल्क प्रयोग:** गैर–व्यावसायिक, गैर–नाफामूलक, शैक्षिक, अनुसन्धान तथा सामाजिक संस्थाहरू र व्यक्तिगत प्रयोगका लागि यो मोडल तथा प्लगइन **पूर्ण रूपमा निःशुल्क** उपलब्ध छ।
- **लिङ्क हटाउन नपाइने सर्त:** यो आवाज, कोड वा WordPress प्लगइन प्रयोग गर्ने जुनसुकै वेबसाइट वा प्रोजेक्टमा विकासकर्ता **कृष्णपक्ष थापा 'KanxeY'** को क्रेडिट र **[https://kanxey.com](https://kanxey.com)** को सक्रिय लिङ्क स्पष्ट रूपमा राख्नैपर्छ। क्रेडिट वा लिङ्क हटाउन वा लुकाउन पाइने छैन।
- **व्यावसायिक प्रयोग:** नाफामूलक कम्पनी, व्यावसायिक समाचार पोर्टल वा सशुल्क सेवाका लागि [https://kanxey.com](https://kanxey.com) मार्फत व्यावसायिक लाइसेन्स लिनु अनिवार्य छ।
- **स्वरको सुरक्षा:** यस मौलिक स्वरको दुरुपयोग, नक्कल वा भ्रामक अडियो निर्माण गर्न पूर्ण रूपमा निषेध छ।

---

**Developed by:** Krishna Paksha Thapa ('KanxeY') · [https://kanxey.com](https://kanxey.com)
