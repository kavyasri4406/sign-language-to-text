import { useCallback, type ReactNode } from 'react'
import CameraView from './CameraView'
import FullCameraView from './FullCameraView'
import { isTwoHanded } from '../config/language'
import { useLanguageStore } from '../store/useLanguageStore'
import { useFullTracking } from '../vision/useFullTracking'
import type { FullTrackedFrame } from '../vision/types'
import type { TrackedFrame } from '../vision/useHandTracking'

interface Props {
  /** Called for every processed frame with the feature vector for the active
   *  language (63-dim one hand, or 159-dim two hands + pose), or null when no
   *  hand is visible. */
  onFeatures: (features: number[] | null, timestampMs: number) => void
  children?: ReactNode
}

/**
 * Camera for letter recognition. One-handed alphabets (ASL) track a single
 * hand; two-handed alphabets (PSL, ISL) track both hands plus upper-body pose,
 * matching what the Data Studio records and the models expect.
 */
export default function LetterCamera({ onFeatures, children }: Props) {
  const language = useLanguageStore((s) => s.language)
  return isTwoHanded(language) ? (
    <TwoHandCamera key={language} onFeatures={onFeatures}>
      {children}
    </TwoHandCamera>
  ) : (
    <OneHandCamera key={language} onFeatures={onFeatures}>
      {children}
    </OneHandCamera>
  )
}

function OneHandCamera({ onFeatures, children }: Props) {
  const onFrame = useCallback(
    (tracked: TrackedFrame) => onFeatures(tracked.features ?? null, tracked.timestampMs),
    [onFeatures],
  )
  return <CameraView onFrame={onFrame}>{children}</CameraView>
}

function TwoHandCamera({ onFeatures, children }: Props) {
  const onFrame = useCallback(
    (tracked: FullTrackedFrame) => {
      const anyHand = tracked.leftHand !== null || tracked.rightHand !== null
      onFeatures(anyHand && tracked.features.length ? tracked.features : null, tracked.timestampMs)
    },
    [onFeatures],
  )
  const { videoRef, canvasRef, status, fps } = useFullTracking({
    onFrame,
    drawOverlay: true,
    trackPose: true,
  })
  return (
    <FullCameraView videoRef={videoRef} canvasRef={canvasRef} status={status} fps={fps}>
      {children}
    </FullCameraView>
  )
}
