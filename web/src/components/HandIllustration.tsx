import { useMemo } from 'react'
import { FEATURE_SIZE, FULL_FEATURE_SIZE, POSE_UPPER_INDICES } from '../vision/types'

/**
 * Draws a recorded handshape as a clean, emoji-style hand: one warm yellow
 * fill, one bold outline around the whole silhouette, smooth rounded fingers,
 * and a thin line only where a finger crosses in front of another part.
 * Plain SVG, so it renders instantly and needs no WebGL.
 *
 * Accepts a 63-dim one-hand vector or a 159-dim two-hand + pose vector. For
 * two hands, the pose wrists place each hand where it really was, so letters
 * where the hands touch look right.
 */

interface Props {
  features: number[]
  className?: string
}

type P3 = { x: number; y: number; z: number }

const FINGERS = [
  [1, 2, 3, 4], // thumb
  [5, 6, 7, 8], // index
  [9, 10, 11, 12], // middle
  [13, 14, 15, 16], // ring
  [17, 18, 19, 20], // pinky
]
const PALM = [0, 1, 2, 5, 9, 13, 17]

// Wrist positions inside the upper-body pose block (MediaPipe pose 15 & 16).
const POSE_OFFSET = FEATURE_SIZE * 2
const LEFT_WRIST = POSE_OFFSET + POSE_UPPER_INDICES.indexOf(15) * 3
const RIGHT_WRIST = POSE_OFFSET + POSE_UPPER_INDICES.indexOf(16) * 3
/** Wrist→knuckle length relative to shoulder width (pose units). */
const HAND_TO_POSE = 0.27

// Emoji palette.
const FILL = '#FFCC4D'
const SHADE = '#F4B43A'
const LINE = '#C98A1E'
const OUTLINE = '#6B4513'
/** The thumb is lighter with a firmer edge, so fist letters (A, E, M, N, S, T),
 *  which differ only in where the thumb sits, stay easy to tell apart. */
const THUMB = '#FFE08A'
const THUMB_LINE = '#A8701A'

function readHand(f: number[], offset: number): P3[] | null {
  const pts: P3[] = []
  let energy = 0
  for (let i = 0; i < 21; i++) {
    const x = f[offset + i * 3]
    const y = f[offset + i * 3 + 1]
    const z = f[offset + i * 3 + 2]
    energy += Math.abs(x) + Math.abs(y)
    pts.push({ x, y, z })
  }
  return energy > 1e-6 ? pts : null
}

/** The hands to draw, in one shared coordinate space. */
function buildHands(features: number[]): P3[][] {
  if (features.length < FULL_FEATURE_SIZE) {
    const h = readHand(features, 0)
    return h ? [h] : []
  }
  const left = readHand(features, 0)
  const right = readHand(features, FEATURE_SIZE)
  const lw = { x: features[LEFT_WRIST], y: features[LEFT_WRIST + 1] }
  const rw = { x: features[RIGHT_WRIST], y: features[RIGHT_WRIST + 1] }
  const poseOk = Math.abs(lw.x) + Math.abs(lw.y) + Math.abs(rw.x) + Math.abs(rw.y) > 1e-6

  const out: P3[][] = []
  const place = (pts: P3[], mirror: number, wrist: { x: number; y: number }, fallbackX: number) => {
    const k = poseOk ? HAND_TO_POSE : 0.5
    const ox = poseOk ? wrist.x : fallbackX
    const oy = poseOk ? wrist.y : 0
    out.push(pts.map((p) => ({ x: ox + p.x * mirror * k, y: oy + p.y * k, z: p.z * k })))
  }
  // Left hands were mirrored into right-hand space when normalised; undo it.
  if (left) place(left, -1, lw, -0.9)
  if (right) place(right, 1, rw, 0.9)
  return out
}

/** A smooth path through points: straight ends, rounded joints. */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 3) return pts.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  })
  let d = `M${pts[0].x},${pts[0].y}`
  for (let i = 1; i < pts.length - 1; i++) {
    const m = mid(pts[i], pts[i + 1])
    d += ` Q${pts[i].x},${pts[i].y} ${i === pts.length - 2 ? `${pts[i + 1].x},${pts[i + 1].y}` : `${m.x},${m.y}`}`
  }
  return d
}

type Shape = { z: number; d: string; width: number; palm: boolean; back: boolean; thumb: boolean }

export default function HandIllustration({ features, className }: Props) {
  const shapes = useMemo(() => {
    const hands = buildHands(features)
    if (hands.length === 0) return null

    const all = hands.flat()
    const xs = all.map((p) => p.x)
    const ys = all.map((p) => p.y)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)

    // First pass: finger thickness in data units, so padding can allow for it.
    const handLen = (p: P3[]) => Math.hypot(p[9].x - p[0].x, p[9].y - p[0].y) || 1
    const thick = Math.max(...hands.map(handLen)) * 0.42
    const span = Math.max(maxX - minX, maxY - minY) + thick * 1.6 || 1
    const scale = 84 / span
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    // Mirror horizontally so it reads like your own hands in a mirror.
    const pt = (p: P3) => ({ x: +(50 - (p.x - cx) * scale).toFixed(2), y: +(50 + (p.y - cy) * scale).toFixed(2) })

    const out: Shape[] = []
    for (const p of hands) {
      const w = handLen(p) * 0.42 * scale
      const zs = p.map((q) => q.z)
      const zMid = (Math.min(...zs) + Math.max(...zs)) / 2
      const zSpan = Math.max(...zs) - Math.min(...zs)
      const palmZ = PALM.reduce((s, i) => s + p[i].z, 0) / PALM.length
      out.push({
        z: palmZ,
        d: 'M' + PALM.map((i) => { const q = pt(p[i]); return `${q.x},${q.y}` }).join(' L') + ' Z',
        width: w * 1.15,
        palm: true,
        back: false,
        thumb: false,
      })
      for (const [fi, chain] of FINGERS.entries()) {
        const z = chain.reduce((s, i) => s + p[i].z, 0) / chain.length
        out.push({
          z,
          d: smoothPath(chain.map((i) => pt(p[i]))),
          width: fi === 0 ? w * 1.05 : fi === 4 ? w * 0.82 : fi === 3 ? w * 0.93 : w,
          palm: false,
          // Fingers clearly behind the palm get a slightly deeper yellow.
          back: zSpan > 1e-6 && z > zMid + zSpan * 0.2,
          thumb: fi === 0,
        })
      }
    }
    // Far parts first (MediaPipe z: larger = further from the camera).
    out.sort((a, b) => b.z - a.z)
    return out
  }, [features])

  const outline = 3.2
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Hand shape illustration">
      <rect x="0" y="0" width="100" height="100" rx="14" fill="#FFF7EC" />
      {shapes ? (
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* One bold outline around the whole silhouette. */}
          {shapes.map((s, i) => (
            <path
              key={`o${i}`}
              d={s.d}
              fill={s.palm ? OUTLINE : 'none'}
              stroke={OUTLINE}
              strokeWidth={s.width + outline * 2}
            />
          ))}
          {/* Fills, far to near; a thin line marks where a part sits in front. */}
          {shapes.map((s, i) => (
            <g key={`f${i}`}>
              {(i > 0 || s.thumb) && (
                <path
                  d={s.d}
                  fill={s.palm ? LINE : 'none'}
                  stroke={s.thumb ? THUMB_LINE : LINE}
                  strokeWidth={s.width + (s.thumb ? 2.4 : 1.6)}
                />
              )}
              <path
                d={s.d}
                fill={s.palm ? FILL : 'none'}
                stroke={s.thumb ? THUMB : s.back ? SHADE : FILL}
                strokeWidth={s.width}
              />
            </g>
          ))}
        </g>
      ) : (
        <text x="50" y="62" textAnchor="middle" fontSize="40" aria-hidden="true">
          ✋
        </text>
      )}
    </svg>
  )
}
