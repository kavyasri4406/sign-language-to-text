import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FilledHand } from './ProceduralHand'

/**
 * A lightweight 3D hand renderer for a single static hand pose.
 * Uses the filled procedural hand — palm surface, tapered fingers,
 * skin tones — so it looks like a real hand, not a wireframe.
 *
 * Auto-frames the camera per pose so every letter renders at a consistent
 * size regardless of whether the hand is compact (fist) or extended (splayed).
 */

interface Props {
  /** 63-dim (single hand) or 159-dim (full two-hand, extracts right hand). */
  features: number[]
  className?: string
  /**
   * If set, the scene is rendered once, handed back as a PNG data URL, and the
   * caller can unmount the canvas to free its WebGL context.
   */
  onCapture?: (dataUrl: string) => void
}

/** Renders the scene on the second frame and returns it as a PNG data URL. */
function Capture({ onCapture }: { onCapture: (dataUrl: string) => void }) {
  const { gl, scene, camera } = useThree()
  const frames = useRef(0)
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    frames.current += 1
    if (frames.current < 2) return
    done.current = true
    gl.render(scene, camera)
    onCapture(gl.domElement.toDataURL('image/png'))
  })
  return null
}

function featuresToVectors(features: number[]): THREE.Vector3[] {
  const isFull = features.length === 159
  const offset = isFull ? 63 : 0
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < 21; i++) {
    pts.push(
      new THREE.Vector3(
        features[offset + i * 3],
        features[offset + i * 3 + 1],
        features[offset + i * 3 + 2],
      ),
    )
  }
  return pts
}

/** Compute bounding sphere radius so we can frame the hand consistently. */
function boundingRadius(verts: THREE.Vector3[]): number {
  const box = new THREE.Box3().setFromPoints(verts)
  const sphere = new THREE.Sphere()
  box.getBoundingSphere(sphere)
  return sphere.radius || 0.15 // fallback to plausible default
}

function StaticHand({ features }: { features: number[] }) {
  const verts = useMemo(() => featuresToVectors(features), [features])

  // Scale the hand group so the bounding sphere always fills roughly the same
  // fraction of the viewport regardless of input pose magnitude.
  const targetRadius = 0.22
  const radius = useMemo(() => boundingRadius(verts), [verts])
  const scale = useMemo(() => targetRadius / Math.max(radius, 1e-6), [radius])

  return (
    <group scale={[scale, -scale, scale]}>
      <FilledHand verts={verts} />
    </group>
  )
}

export default function HandSnapshot3D({ features, className, onCapture }: Props) {
  return (
    <div
      className={`rounded-2xl overflow-hidden bg-ink-900 ${className ?? ''}`}
      aria-hidden="true"
    >
      <Canvas
        camera={{ position: [0, -0.02, 0.85], fov: 35 }}
        style={{ width: '100%', aspectRatio: '1' }}
        gl={{ antialias: true, alpha: false }}
        dpr={[1, 1.5]}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[2, 2, 2]} intensity={0.7} />
        <directionalLight position={[-1, -0.5, -1]} intensity={0.3} />
        <StaticHand features={features} />
        {onCapture && <Capture onCapture={onCapture} />}
      </Canvas>
    </div>
  )
}
