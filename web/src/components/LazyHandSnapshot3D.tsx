import { useEffect, useRef, useState } from 'react'
import HandSnapshot3D from './HandSnapshot3D'

/**
 * Gallery-friendly version of HandSnapshot3D.
 *
 * Browsers cap live WebGL contexts per page (often ~16). The Learn gallery has
 * 24+ cards, so keeping one Canvas per card made Chrome drop the oldest
 * contexts, which then showed as broken images or blank tiles.
 *
 * Instead, each card renders its hand once, keeps the result as a PNG, and
 * unmounts the Canvas. A small queue limits how many canvases exist at the
 * same time, and finished snapshots are cached for the rest of the session.
 */

interface Props {
  features: number[]
  className?: string
}

const MAX_LIVE_CANVASES = 3
const snapshotCache = new WeakMap<number[], string>()

let liveCanvases = 0
const waiting: Array<() => void> = []

function acquireSlot(start: () => void) {
  if (liveCanvases < MAX_LIVE_CANVASES) {
    liveCanvases += 1
    start()
  } else {
    waiting.push(start)
  }
}

function releaseSlot() {
  const next = waiting.shift()
  if (next) {
    next()
  } else {
    liveCanvases = Math.max(0, liveCanvases - 1)
  }
}

function cancelWaiting(start: () => void) {
  const i = waiting.indexOf(start)
  if (i !== -1) waiting.splice(i, 1)
}

export default function LazyHandSnapshot3D({ features, className }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [image, setImage] = useState<string | undefined>(() => snapshotCache.get(features))
  const [rendering, setRendering] = useState(false)
  const holdingSlot = useRef(false)

  // Mount only when the card is near the viewport.
  useEffect(() => {
    if (image) return
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [image])

  // Once visible, wait for a free canvas slot, then render.
  useEffect(() => {
    if (!visible || image) return
    const start = () => {
      holdingSlot.current = true
      setRendering(true)
    }
    acquireSlot(start)
    return () => {
      cancelWaiting(start)
      if (holdingSlot.current) {
        holdingSlot.current = false
        releaseSlot()
      }
    }
  }, [visible, image])

  const handleCapture = (dataUrl: string) => {
    snapshotCache.set(features, dataUrl)
    setImage(dataUrl)
    setRendering(false)
    if (holdingSlot.current) {
      holdingSlot.current = false
      releaseSlot()
    }
  }

  return (
    <div ref={ref} className={className}>
      {image ? (
        <img
          src={image}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="w-full aspect-square rounded-2xl bg-ink-900 object-cover"
        />
      ) : rendering ? (
        <HandSnapshot3D features={features} onCapture={handleCapture} className="w-full aspect-square" />
      ) : (
        <div className="w-full aspect-square grid place-items-center text-4xl text-ink-300 bg-ink-900 rounded-2xl">
          ✋
        </div>
      )}
    </div>
  )
}
