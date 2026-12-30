# 🤟 SignBridge — ASL, PSL & ISL Sign Language Tutor

> **Learn sign language. Be understood.**
> A free, open-source browser app that teaches **American Sign Language (ASL)**, **Pakistan Sign Language (PSL)** and **Indian Sign Language (ISL)** with live camera feedback — and interprets your signing into spoken words. All computer vision runs **in your browser**; your camera never leaves your device.

**▶️ Live demo: [sign-language-to-text-4mcp.onrender.com](https://sign-language-to-text-4mcp.onrender.com)** — works out of the box; no install, no sign-up.

> This version is maintained by [Kavya Sri N](https://github.com/kavyasri4406). It builds on [SignBridge by mhmdtaha091](https://github.com/mhmdtaha091/SignBridge) (MIT); see [What I added](#what-i-added).

**Status: ASL + PSL fingerspelling and word signs, ISL fingerspelling, with a 3D avatar tutor.** ASL and PSL ship with built-in recognition models and seed data, so the app recognizes signs immediately; ISL learns from your own samples. Recording your own samples fine-tunes it to your hands. See the [roadmap](docs/ROADMAP.md) for what's next.

<p align="center">
  <img src="docs/demo.gif" alt="SignBridge demo: emoji-style letter pictures, a letter page, and switching between ASL, PSL and ISL" width="860" />
</p>

## What I added

| Area | Change |
|---|---|
| 🇮🇳 **Indian Sign Language** | A third language in the picker. ISL fingerspelling is two-handed, so it uses both-hand + pose tracking. There is no public ISL model to ship, so SignBridge learns ISL from your own hands in the Data Studio, and every letter links to an ISLRTC video. Word-sign screens say clearly that ISL words are coming soon instead of showing a broken model. |
| ✨ **Sentence builder** | Interpret → Words turns signs into readable English as you go: `want go home` → *"I want to go home."*, `please help` → *"Help, please!"*. Small rule-based grammar, runs instantly in the browser, and **Speak sentence** reads it aloud. |
| ✋ **Clear letter pictures** | The 3D hand cards were hard to read and broke when many were on screen. Each letter is now a flat, emoji-style hand drawn from the recorded handshape, with the thumb highlighted so fist letters (A, E, M, N, S, T) are easy to tell apart. Plain SVG, so it loads instantly. |
| 🧠 **Word models fixed** | The bundled word-sign models were exported with Keras 3, which TensorFlow.js can't load. A small custom GRU runner now runs them directly, so word practice and interpreting work again. |
| 🐛 **Bug fixes** | Samples are now stored per language (they used to mix), the app reloads the right models when you switch language, and two-handed alphabets use two-hand tracking in Practice and Interpret. |

94 unit tests across 10 files pass (`npm test`), up from 63.

## Metrics

All numbers are real, measured, and verifiable:

| Model | Accuracy | Vocabulary | Notes |
|-------|----------|-----------|-------|
| ASL Letters (MLP) | **94.7%** | 24 letters (A–Y, no J/Z motion) | Held-out test set |
| ASL Words (GRU) | **96.2%** | 25 words, 706 sequences | Temporal model, 30-frame windows |
| PSL Letters (1-NN) | **99.0%** | 18 letters (BANZSL two-handed) | Random-split baseline |
| PSL Words (1-NN) | **86.7%** | 69 words | Single-frame features |
| PSL Words GRU, cross-source | **39.4%** webcam · **27.0%** mobile | 62 words | Train on `laptop_data` only, test on unseen capture sources — recording-level majority vote ([methodology](docs/DATASET.md#cross-source-evaluation-m5)) |

**The honest generalization number.** The same GRU that scores 87.2% on a random
in-source split drops to 39.4% (webcam) / 27.0% (mobile) when trained on one capture
setup and tested on another (`ml/cross_source_gru_eval.py`, run log in
`ml/results/`). That ~48-point gap is the real finding: capture-setup shift — not
model capacity — dominates PSL word-sign error, which is why the roadmap prioritizes
multi-source data collection over architecture work.

**Real-device latency + FPS:** not yet measured (benchmark harness ready in
`web/src/recognition/benchmark.ts`). **signGate FP rate:** not yet measured.

## What it does

| Mode | What happens |
|---|---|
| **Learn** | A–Z gallery of handshapes with tips and 3D reference hand models. Toggle between ASL (one-handed) and PSL (two-handed BANZSL alphabet). |
| **Practice** | The app shows a letter or word, you sign it at the camera, and it tells you instantly if you got it right. Streaks, per-letter/word mastery. |
| **Interpret** | Sign in front of your camera → words assemble → spoken aloud with the Web Speech API. Fingerspelling (ABC) and word-sign modes. |
| **3D Tutor** | A three.js avatar demonstrates a sign, you mimic it, and DTW scores your form with targeted feedback. |
| **Data Studio** | *Optional* — fine-tune to your own hands in ~10 minutes: record landmark samples per sign, check quality, and train a small neural net, all on-device. |

## PSL — why it matters

Pakistan Sign Language is used by millions of Deaf Pakistanis but has almost no digital learning tools. SignBridge is the first browser-based PSL tutor with its own landmark dataset pipeline:

```
PakistanSignLanguageDatasetV2 (video) → MediaPipe Hands → 159-dim normalized landmarks
                                         → MLP (letters, 99.0% accuracy, 18 letters)
                                         → GRU (word signs, 86.7% accuracy, 69 words)
```

PSL uses the two-handed BANZSL fingerspelling system (shared with British and Australian Sign Language), fundamentally different from ASL's one-handed alphabet. The toggle in the nav bar switches vocab, models, and reference data for both languages.

## How it works

```
Webcam → MediaPipe HandLandmarker (WASM, in-browser) → 21 hand landmarks (×2 for PSL)
       → normalization (translation/scale/handedness-invariant)
       → classifier (KNN baseline, or TF.js MLP/GRU you train in-browser)
       → stability gate (a sign counts only after ~6–8 steady frames)
       → text buffer → Web Speech API 🔊
```

Landmarks instead of raw video makes recognition fast, private, and robust to lighting, skin tone, and background — and the training data is tiny (63–159 numbers per sample, never images).

**Privacy by architecture:** there is no backend. No video, no landmarks, nothing is uploaded anywhere. Training data lives in your browser's IndexedDB and is exportable as JSON.

## Recognition performance

| Model | Language | Type | Accuracy | Vocab |
|---|---|---|---|---|
| ASL letters (MLP) | ASL | Fingerspelling | 94.7% | 24 letters |
| ASL words (GRU) | ASL | Word signs | 96.2% | 25 words |
| PSL letters (MLP) | PSL | Fingerspelling | 99.0% | 18 letters |
| PSL words (GRU) | PSL | Word signs | 86.7% | 69 words |

All numbers are held-out validation accuracy on real landmark data. Model weights are bundled as small TF.js exports; training scripts and larger Keras/H5 weights are in the [ml/](ml/) directory and on the [GitHub Releases](https://github.com/mhmdtaha091/SignBridge/releases) page.

## Performance

SignBridge runs entirely client-side. Every millisecond counts on the live-interpret path:

| Metric | Value | Notes |
|---|---|---|
| Camera + MediaPipe FPS | 15–30 | Device-dependent; MediaPipe HandLandmarker WASM |
| MLP inference (letters) | < 1 ms | 63/159-dim → softmax, one forward pass |
| KNN inference (letters) | < 5 ms | Distance-weighted search over user samples |
| GRU inference (word signs) | ~5–15 ms | 30-frame rolling window, single step |
| End-to-end latency | ~50–100 ms | Camera frame → landmark → classify → speech |
| signGate false-positive rate | TBD | M5 — scripted 2-minute session, tune confidence threshold (see [roadmap](docs/ROADMAP.md#m5)) |

Performance varies by device, GPU availability, and number of user-recorded KNN samples. The numbers above are architecture-expected; measured numbers from a real mid-range phone will replace them in M5. Run `benchmark()` from the browser console (see [`web/src/recognition/benchmark.ts`](web/src/recognition/benchmark.ts)) to measure on your own device.

## Cross-source evaluation (M5)

The PSL dataset has three recording sources — `laptop_data`, `webcam_data`, and
`mobile_data`. Training the word-sign GRU on `laptop_data` only and testing on the
other two measures how well the model generalizes to capture setups it has never
seen: **39.4%** (webcam) and **27.0%** (mobile) recording-level accuracy vs 87.2%
on an in-source random split. Pipeline: [`ml/cross_source_gru_eval.py`](ml/cross_source_gru_eval.py)
(seeded, config captured in `ml/results/`). Full methodology + discussion in
[docs/DATASET.md](docs/DATASET.md#cross-source-evaluation-m5).

## Run it locally

```bash
cd web
npm install
npm run dev     # open http://localhost:5173
npm test        # unit tests (normalization, stability gate, KNN)
npm run build   # production build (static, deployable anywhere)
```

Requires Node 20+ and a webcam. First load downloads the MediaPipe hand model (~few MB, then cached).

### Build the ISL starter model

ISL ships without a bundled model, so a new visitor has to record their own samples first. To bundle one:

1. In the app, pick 🇮🇳 ISL, record every letter in the **Data Studio** (15+ samples each, moving your hands a little), then press **Export JSON**.
2. Train the starter from that file:

   ```bash
   cd web
   node scripts/train-isl-starter.mjs ~/Downloads/signbridge-samples-YYYY-MM-DD.json
   ```

   It trains the same 128→64 network as the ASL and PSL starters, prints accuracy on a held-out 15% of your samples, and lists any letters worth re-recording. It writes `public/models/isl-default/model.json` and `public/seed/isl-fingerspelling.json`.
3. Set `hasStarterModel: true` for `isl` in `src/config/language.ts`.

Samples from more than one signer make the model work better for other people.

## Honest scope

SignBridge recognizes **fingerspelling and a fixed vocabulary of word signs** in ASL and PSL, and ISL fingerspelling trained on your own hands. It is **not** a conversational sign-language translator — full sign language translation, with its grammar of motion, space, and facial expression, remains an open research problem. PSL word-sign recognition uses a community-contributed dataset and is less accurate than the ASL model; we're working to improve it. We say this up front out of respect for the Deaf community and the depth of their languages. Learn from Deaf teachers; use SignBridge to practice and to bridge small moments.

## Contributing

All contributions welcome — code, design, ASL/PSL expertise, and donated (landmark-only) training samples via the Data Studio's JSON export. See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/DATASET.md](docs/DATASET.md).

## License

[MIT](LICENSE) — free forever.
