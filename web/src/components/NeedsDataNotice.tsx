import { LinkButton } from './ui/Button'
import { LANGUAGES } from '../config/language'
import { useLanguageStore } from '../store/useLanguageStore'

/** Friendly empty state shown when a live feature has no training data yet. */
export default function NeedsDataNotice({ feature }: { feature: string }) {
  const meta = LANGUAGES[useLanguageStore((s) => s.language)]
  return (
    <div className="rounded-3xl bg-sun-100 border-2 border-sun-400/40 p-8 text-center">
      <span className="text-5xl" aria-hidden="true">
        👋
      </span>
      <h2 className="mt-4 text-2xl font-extrabold">First, teach SignBridge your hands</h2>
      {!meta.hasStarterModel && (
        <p className="mt-2 font-bold text-ink-900 max-w-md mx-auto">
          {meta.flag} {meta.name} has no bundled model yet, so SignBridge learns it from your own
          hands.
        </p>
      )}
      <p className="mt-2 text-ink-700 max-w-md mx-auto">
        {feature} uses a tiny model trained on <em>your</em> hands, right in your browser. Record
        a few quick samples per letter in the Data Studio — about ten minutes for the whole
        alphabet — and you're set.
      </p>
      <LinkButton to="/studio" className="mt-5">
        Open the Data Studio
      </LinkButton>
    </div>
  )
}
