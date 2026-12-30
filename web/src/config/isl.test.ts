import { describe, expect, it } from 'vitest'
import { LANGUAGES, LANGUAGE_LIST, isTwoHanded } from './language'
import { ISL_LETTERS, ISL_WORD_SIGNS } from './islVocab'
import { FEATURE_SIZE, FULL_FEATURE_SIZE, getFeatureSize } from '../vision/types'
import { recordLanguage } from '../store/samplesDb'

describe('Indian Sign Language', () => {
  it('covers the whole A–Z alphabet once', () => {
    expect(ISL_LETTERS.map((l) => l.letter).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  })
  it('is two-handed, like PSL', () => {
    expect(isTwoHanded('isl')).toBe(true)
    expect(getFeatureSize('isl')).toBe(FULL_FEATURE_SIZE)
    expect(getFeatureSize('asl')).toBe(FEATURE_SIZE)
  })
  it('ships no bundled models (learned from the user)', () => {
    expect(LANGUAGES.isl.hasStarterModel).toBe(false)
    expect(LANGUAGES.isl.wordModelDir).toBeNull()
    expect(ISL_WORD_SIGNS).toHaveLength(0)
  })
  it('links each letter to an ISLRTC video search', () => {
    expect(LANGUAGES.isl.letterVideoUrl('B')).toContain('ISLRTC')
    expect(LANGUAGES.isl.letterVideoUrl('B')).toMatch(/\+B$/)
  })
  it('is offered in the language picker', () => {
    expect(LANGUAGE_LIST.map((l) => l.id)).toEqual(['asl', 'psl', 'isl'])
  })
})

describe('recordLanguage', () => {
  const rec = (n: number, language?: 'asl' | 'psl' | 'isl') => ({
    label: 'A',
    features: new Array(n).fill(0),
    createdAt: 0,
    language,
  })
  it('uses the stored language when present', () => {
    expect(recordLanguage(rec(159, 'isl'))).toBe('isl')
  })
  it('infers older untagged records from their size', () => {
    expect(recordLanguage(rec(63))).toBe('asl')
    expect(recordLanguage(rec(159))).toBe('psl')
  })
})
