/**
 * Sign language registry and metadata.
 * Adding a new language = adding an entry here + a vocab file + (optionally) a model.
 */

export type SignLanguage = 'asl' | 'psl' | 'isl'

export interface LanguageMeta {
  id: SignLanguage
  name: string
  nativeName: string
  flag: string
  /** Text direction for TTS output. */
  direction: 'ltr' | 'rtl'
  /**
   * Two-handed fingerspelling (PSL/BANZSL, ISL) needs both hands + upper-body
   * pose (159-dim features); one-handed (ASL) needs a single hand (63-dim).
   */
  twoHanded: boolean
  /** A bundled starter letter model ships in public/models/<id>-default. */
  hasStarterModel: boolean
  /** Folder in public/models with a bundled word-sign model, if any. */
  wordModelDir: string | null
  /** Where learners can watch real signers for a letter. */
  letterVideoUrl: (letter: string) => string
}

export const LANGUAGES: Record<SignLanguage, LanguageMeta> = {
  asl: {
    id: 'asl',
    name: 'American Sign Language',
    nativeName: 'ASL',
    flag: '🇺🇸',
    direction: 'ltr',
    twoHanded: false,
    hasStarterModel: true,
    wordModelDir: 'gru-word-signs',
    letterVideoUrl: (l) =>
      `https://www.lifeprint.com/asl101/fingerspelling/abc.htm#${l.toLowerCase()}`,
  },
  psl: {
    id: 'psl',
    name: 'Pakistan Sign Language',
    nativeName: 'PSL',
    flag: '🇵🇰',
    direction: 'ltr',
    twoHanded: true,
    hasStarterModel: true,
    wordModelDir: 'psl-gru-word-signs',
    letterVideoUrl: (l) =>
      `https://www.youtube.com/results?search_query=PSL+pakistan+sign+language+letter+${l}`,
  },
  isl: {
    id: 'isl',
    name: 'Indian Sign Language',
    nativeName: 'ISL',
    flag: '🇮🇳',
    direction: 'ltr',
    twoHanded: true,
    hasStarterModel: false,
    wordModelDir: null,
    letterVideoUrl: (l) =>
      `https://www.youtube.com/results?search_query=ISLRTC+indian+sign+language+alphabet+${l}`,
  },
}

export const LANGUAGE_LIST: LanguageMeta[] = Object.values(LANGUAGES)

export function isTwoHanded(language: SignLanguage): boolean {
  return LANGUAGES[language].twoHanded
}
