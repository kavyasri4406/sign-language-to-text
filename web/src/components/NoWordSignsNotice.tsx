import type { ReactNode } from 'react'
import { LinkButton } from './ui/Button'
import { LANGUAGES } from '../config/language'
import { useLanguageStore } from '../store/useLanguageStore'

/** Shown on word-sign screens for a language that has no word-sign model yet. */
export function NoWordSignsNotice({ title }: { title: string }) {
  const language = useLanguageStore((s) => s.language)
  const meta = LANGUAGES[language]
  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      {title && <h1 className="text-4xl font-black mb-8">{title}</h1>}
      <div className="rounded-3xl bg-sky-100 border-2 border-sky-200 p-8 text-center">
        <span className="text-5xl" aria-hidden="true">
          {meta.flag}
        </span>
        <h2 className="mt-4 text-2xl font-extrabold">
          {meta.name} word signs are coming soon
        </h2>
        <p className="mt-2 text-ink-700 max-w-md mx-auto">
          {meta.nativeName} currently supports fingerspelling (A–Z), trained on your own hands in
          the Data Studio. Word signs need a model trained on many signers, which isn't ready
          yet. Switch to ASL or PSL from the language menu to try word signs today.
        </p>
        <div className="mt-5 flex flex-wrap gap-3 justify-center">
          <LinkButton to="/studio">Teach letters in the Data Studio</LinkButton>
          <LinkButton to="/learn" variant="secondary">
            Learn the {meta.nativeName} alphabet
          </LinkButton>
        </div>
      </div>
    </section>
  )
}

/** Renders children only when the active language has word signs. */
export function RequiresWordSigns({ title, children }: { title: string; children: ReactNode }) {
  const language = useLanguageStore((s) => s.language)
  if (!LANGUAGES[language].wordModelDir) return <NoWordSignsNotice title={title} />
  return <>{children}</>
}
