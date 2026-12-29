import * as tf from '@tensorflow/tfjs'

/**
 * Runs a Keras 3 Sequential GRU model exported with the TF.js converter.
 *
 * tf.loadLayersModel can't load these files: Keras 3 writes `batch_shape`
 * instead of `batch_input_shape`, and its GRU default `reset_after=True` is
 * not implemented by TF.js layers. So we read the weights ourselves and run
 * the forward pass with plain TF.js ops.
 *
 * Supported layers: InputLayer, GRU (reset_after true or false), Dropout
 * (a no-op at inference), Dense. `predict` returns the final Dense layer's
 * logits (before softmax) so callers can apply softmax once.
 */

interface LayerSpec {
  class_name: string
  config: Record<string, unknown> & { name: string }
}

type Step =
  | {
      kind: 'gru'
      units: number
      resetAfter: boolean
      returnSequences: boolean
      kernel: tf.Tensor2D
      recurrentKernel: tf.Tensor2D
      inputBias: tf.Tensor1D
      recurrentBias: tf.Tensor1D | null
    }
  | { kind: 'dense'; kernel: tf.Tensor2D; bias: tf.Tensor1D | null; activation: string }

export class KerasGruModel {
  private readonly steps: Step[]

  private constructor(steps: Step[]) {
    this.steps = steps
  }

  static async load(url: string): Promise<KerasGruModel> {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Could not fetch ${url}: ${res.status}`)
    const json = await res.json()

    const config = json?.modelTopology?.model_config
    if (config?.class_name !== 'Sequential') {
      throw new Error('KerasGruModel only supports Sequential models')
    }
    const modelName: string = config.config?.name ?? ''
    const layers: LayerSpec[] = config.config.layers

    const base = url.slice(0, url.lastIndexOf('/') + 1)
    const raw = await tf.io.loadWeights(json.weightsManifest, base)

    // Normalise names: "signbridge_gru/gru1/gru_cell/kernel" -> "gru1/kernel"
    const weights = new Map<string, tf.Tensor>()
    for (const [name, tensor] of Object.entries(raw)) {
      let key = name
      if (modelName && key.startsWith(`${modelName}/`)) key = key.slice(modelName.length + 1)
      key = key.replace(/\/gru_cell\//, '/')
      weights.set(key, tensor)
    }
    const get = (key: string): tf.Tensor => {
      const t = weights.get(key)
      if (!t) throw new Error(`Missing weight ${key}`)
      return t
    }

    const steps: Step[] = []
    for (const layer of layers) {
      const c = layer.config
      const name = c.name
      switch (layer.class_name) {
        case 'InputLayer':
        case 'Dropout':
          break
        case 'GRU': {
          if (c.activation !== 'tanh' || c.recurrent_activation !== 'sigmoid') {
            throw new Error(`GRU ${name}: unsupported activations`)
          }
          if (c.go_backwards) throw new Error(`GRU ${name}: go_backwards is not supported`)
          const units = c.units as number
          const resetAfter = c.reset_after !== false
          const kernel = get(`${name}/kernel`) as tf.Tensor2D
          const recurrentKernel = get(`${name}/recurrent_kernel`) as tf.Tensor2D
          let inputBias: tf.Tensor1D
          let recurrentBias: tf.Tensor1D | null = null
          if (c.use_bias === false) {
            inputBias = tf.zeros([3 * units])
          } else {
            const bias = get(`${name}/bias`)
            if (resetAfter) {
              // shape [2, 3*units]: row 0 = input bias, row 1 = recurrent bias
              const [b0, b1] = tf.unstack(bias) as tf.Tensor1D[]
              inputBias = b0
              recurrentBias = b1
            } else {
              inputBias = bias as tf.Tensor1D
            }
          }
          steps.push({
            kind: 'gru',
            units,
            resetAfter,
            returnSequences: Boolean(c.return_sequences),
            kernel,
            recurrentKernel,
            inputBias,
            recurrentBias,
          })
          break
        }
        case 'Dense': {
          steps.push({
            kind: 'dense',
            kernel: get(`${name}/kernel`) as tf.Tensor2D,
            bias: c.use_bias === false ? null : (get(`${name}/bias`) as tf.Tensor1D),
            activation: (c.activation as string) ?? 'linear',
          })
          break
        }
        default:
          throw new Error(`KerasGruModel: unsupported layer ${layer.class_name}`)
      }
    }
    return new KerasGruModel(steps)
  }

  /** x: [batch, time, features] -> logits [batch, classes]. Call inside tf.tidy. */
  predict(x: tf.Tensor): tf.Tensor {
    let out: tf.Tensor = x
    const last = this.steps.length - 1
    this.steps.forEach((step, i) => {
      if (step.kind === 'gru') {
        out = runGru(out as tf.Tensor3D, step)
      } else {
        out = tf.matMul(out as tf.Tensor2D, step.kernel)
        if (step.bias) out = tf.add(out, step.bias)
        // Leave the final layer as logits; apply hidden activations.
        if (i !== last) out = activate(out, step.activation)
      }
    })
    return out
  }
}

function activate(x: tf.Tensor, activation: string): tf.Tensor {
  switch (activation) {
    case 'linear':
      return x
    case 'relu':
      return tf.relu(x)
    case 'tanh':
      return tf.tanh(x)
    case 'sigmoid':
      return tf.sigmoid(x)
    case 'softmax':
      return tf.softmax(x)
    default:
      throw new Error(`Unsupported activation ${activation}`)
  }
}

function runGru(x: tf.Tensor3D, s: Extract<Step, { kind: 'gru' }>): tf.Tensor {
  const [batch, time] = x.shape
  const u = s.units
  // Input projections for every time step at once: [batch, time, 3u]
  const xProj = tf.add(
    tf.reshape(tf.matMul(tf.reshape(x, [batch * time, x.shape[2]]), s.kernel), [batch, time, 3 * u]),
    s.inputBias,
  )
  const xSteps = tf.unstack(xProj, 1) as tf.Tensor2D[]

  // Keras gate order: z (update), r (reset), h (candidate)
  const [uz, ur, uh] = tf.split(s.recurrentKernel, 3, 1) as tf.Tensor2D[]
  let h: tf.Tensor2D = tf.zeros([batch, u])
  const outputs: tf.Tensor2D[] = []

  for (const xt of xSteps) {
    const [xz, xr, xh] = tf.split(xt, 3, 1)
    let z: tf.Tensor
    let r: tf.Tensor
    let hh: tf.Tensor
    if (s.resetAfter) {
      let inner = tf.matMul(h, s.recurrentKernel) as tf.Tensor
      if (s.recurrentBias) inner = tf.add(inner, s.recurrentBias)
      const [rz, rr, rh] = tf.split(inner, 3, 1)
      z = tf.sigmoid(tf.add(xz, rz))
      r = tf.sigmoid(tf.add(xr, rr))
      hh = tf.tanh(tf.add(xh, tf.mul(r, rh)))
    } else {
      z = tf.sigmoid(tf.add(xz, tf.matMul(h, uz)))
      r = tf.sigmoid(tf.add(xr, tf.matMul(h, ur)))
      hh = tf.tanh(tf.add(xh, tf.matMul(tf.mul(r, h) as tf.Tensor2D, uh)))
    }
    h = tf.add(tf.mul(z, h), tf.mul(tf.sub(1, z), hh)) as tf.Tensor2D
    outputs.push(h)
  }
  return s.returnSequences ? tf.stack(outputs, 1) : h
}
