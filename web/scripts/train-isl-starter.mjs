#!/usr/bin/env node
/**
 * Build the bundled ISL starter model from a Data Studio export.
 *
 *   1. In the app, pick 🇮🇳 ISL, record every letter in the Data Studio
 *      (15+ samples each, moving your hands a little), then "Export JSON".
 *   2. node scripts/train-isl-starter.mjs path/to/signbridge-samples-*.json
 *
 * Writes, in the same format as the ASL/PSL starters:
 *   public/models/isl-default/model.json   (128→64 MLP weights)
 *   public/seed/isl-fingerspelling.json    (balanced seed for KNN + letter pictures)
 *
 * The accuracy it prints is measured on a held-out 15% of your samples. It
 * says how well the model knows *your* hands; other signers will be lower.
 *
 * Options: --out <dir> (default: public), --seed-per-letter <n> (default 12)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as tf from '@tensorflow/tfjs'

const FEATURE_SIZE = 159 // two hands + upper-body pose
const MIN_PER_LETTER = 8
const HERE = path.dirname(fileURLToPath(import.meta.url))

function parseArgs(argv) {
  const args = { input: null, out: path.join(HERE, '..', 'public'), seedPerLetter: 12 }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') args.out = argv[++i]
    else if (argv[i] === '--seed-per-letter') args.seedPerLetter = Number(argv[++i])
    else args.input = argv[i]
  }
  if (!args.input) {
    console.error('usage: node scripts/train-isl-starter.mjs <export.json> [--out dir]')
    process.exit(1)
  }
  return args
}

/** Small deterministic PRNG so runs are reproducible. */
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function load(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!Array.isArray(raw)) throw new Error('expected a JSON array of { label, features }')
  const ok = raw.filter(
    (r) =>
      r &&
      typeof r.label === 'string' &&
      /^[A-Z]$/.test(r.label) &&
      Array.isArray(r.features) &&
      r.features.length === FEATURE_SIZE &&
      r.features.every(Number.isFinite),
  )
  const dropped = raw.length - ok.length
  if (dropped) {
    console.warn(`skipped ${dropped} records that are not two-handed (159-number) A–Z samples`)
  }
  return ok
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  await tf.setBackend('cpu')
  const rand = rng(42)

  const records = load(args.input)
  const byLabel = new Map()
  for (const r of records) {
    if (!byLabel.has(r.label)) byLabel.set(r.label, [])
    byLabel.get(r.label).push(r.features)
  }
  const thin = [...byLabel].filter(([, v]) => v.length < MIN_PER_LETTER).map(([k]) => k)
  for (const l of thin) byLabel.delete(l)
  const labels = [...byLabel.keys()].sort()
  if (labels.length < 2) throw new Error('need at least 2 letters with enough samples')

  const missing = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((l) => !labels.includes(l))
  console.log(`samples=${records.length} letters=${labels.length} (${labels.join('')})`)
  if (thin.length) console.warn(`left out (fewer than ${MIN_PER_LETTER} samples): ${thin.join(' ')}`)
  if (missing.length) console.warn(`not in the model: ${missing.join(' ')}`)

  // Stratified 85/15 split.
  const train = []
  const test = []
  for (const [li, l] of labels.entries()) {
    const rows = shuffle([...byLabel.get(l)], rand)
    const nTest = Math.max(1, Math.round(rows.length * 0.15))
    rows.forEach((f, i) => (i < nTest ? test : train).push({ f, y: li }))
  }
  shuffle(train, rand)

  const toTensors = (rows) => [
    tf.tensor2d(rows.map((r) => r.f)),
    tf.oneHot(tf.tensor1d(rows.map((r) => r.y), 'int32'), labels.length),
  ]
  const [xTr, yTr] = toTensors(train)
  const [xTe, yTe] = toTensors(test)

  // Same graph as the in-browser MLP and the bundled starters.
  const model = tf.sequential({
    layers: [
      tf.layers.dense({ inputShape: [FEATURE_SIZE], units: 128, activation: 'relu' }),
      tf.layers.dropout({ rate: 0.3 }),
      tf.layers.dense({ units: 64, activation: 'relu' }),
      tf.layers.dense({ units: labels.length, activation: 'softmax' }),
    ],
  })
  model.compile({ optimizer: tf.train.adam(1e-3), loss: 'categoricalCrossentropy', metrics: ['accuracy'] })
  await model.fit(xTr, yTr, {
    epochs: 300,
    batchSize: 32,
    shuffle: true,
    validationSplit: 0.1,
    verbose: 0,
    callbacks: tf.callbacks.earlyStopping({ monitor: 'val_loss', patience: 25 }),
  })

  // Held-out accuracy and per-letter recall.
  const pred = model.predict(xTe).argMax(1).arraySync()
  const truth = test.map((r) => r.y)
  const correct = pred.filter((p, i) => p === truth[i]).length
  const acc = correct / truth.length
  console.log(`\nheld-out accuracy: ${(acc * 100).toFixed(1)}% (${correct}/${truth.length})`)
  const weak = labels.filter((_, li) => {
    const idx = truth.map((t, i) => (t === li ? i : -1)).filter((i) => i >= 0)
    return idx.length && idx.filter((i) => pred[i] === li).length / idx.length < 0.8
  })
  if (weak.length) console.warn(`letters to re-record (recall < 80%): ${weak.join(' ')}`)

  // Export in setWeights order: [k1,b1,k2,b2,k3,b3].
  const weights = model.getWeights().map((w) => w.arraySync())
  const round = (v) => (Array.isArray(v) ? v.map(round) : Math.round(v * 1e6) / 1e6)
  const out = {
    format: 'signbridge-mlp-weights-v1',
    featureSize: FEATURE_SIZE,
    labels,
    valAccuracy: Math.round(acc * 1e4) / 1e4,
    source: 'Indian Sign Language samples recorded in the SignBridge Data Studio (2-hand + pose, 159-dim)',
    architecture: [
      { units: 128, activation: 'relu' },
      { dropout: 0.3 },
      { units: 64, activation: 'relu' },
      { units: labels.length, activation: 'softmax' },
    ],
    weights: round(weights),
  }
  const modelPath = path.join(args.out, 'models', 'isl-default', 'model.json')
  fs.mkdirSync(path.dirname(modelPath), { recursive: true })
  fs.writeFileSync(modelPath, JSON.stringify(out))

  const seed = []
  for (const l of labels) {
    for (const f of shuffle([...byLabel.get(l)], rand).slice(0, args.seedPerLetter)) {
      seed.push({ label: l, features: f.map((v) => Math.round(v * 1e5) / 1e5) })
    }
  }
  const seedPath = path.join(args.out, 'seed', 'isl-fingerspelling.json')
  fs.mkdirSync(path.dirname(seedPath), { recursive: true })
  fs.writeFileSync(seedPath, JSON.stringify(seed))

  const kb = (p) => Math.round(fs.statSync(p).size / 1024)
  console.log(`wrote ${modelPath} (${kb(modelPath)} KB)`)
  console.log(`wrote ${seedPath} (${seed.length} samples, ${kb(seedPath)} KB)`)
  console.log("\nlast step: set hasStarterModel: true for 'isl' in src/config/language.ts")
}

main().catch((e) => {
  console.error(e.message ?? e)
  process.exit(1)
})
