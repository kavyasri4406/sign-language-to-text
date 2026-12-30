import { describe, expect, it } from 'vitest'
import { buildSentence, tokenize } from './sentence'

describe('tokenize', () => {
  it('keeps multi-word labels together', () => {
    expect(tokenize('thank you friend', ['thank you'])).toEqual(['thank you', 'friend'])
  })
  it('drops a sign recognised twice in a row', () => {
    expect(tokenize('want want go home')).toEqual(['want', 'go', 'home'])
  })
  it('ignores case and punctuation', () => {
    expect(tokenize('Hello, WATER!')).toEqual(['hello', 'water'])
  })
})

describe('buildSentence', () => {
  const cases: [string, string][] = [
    ['', ''],
    ['hello', 'Hello!'],
    ['thank you', 'Thank you!'],
    ['how are you', 'How are you?'],
    ['want go home', 'I want to go home.'],
    ['need go bathroom', 'I need to go to the bathroom.'],
    ['go school', 'I go to school.'],
    ['want water', 'I want water.'],
    ['need help', 'I need help.'],
    ['love family', 'I love my family.'],
    ['like eat', 'I like to eat.'],
    ['help', 'Help!'],
    ['stop', 'Stop!'],
    ['please help', 'Help, please!'],
    ['please go home', 'Please go home.'],
    ['want water please', 'I want water, please.'],
    ['food good', 'The food is good.'],
    ['friend happy', 'My friend is happy.'],
    ['hello want eat', 'Hello! I want to eat.'],
    ['sorry thank you', 'Sorry. Thank you!'],
    ['zebra', 'Zebra.'],
  ]
  for (const [input, expected] of cases) {
    it(`"${input}" → "${expected}"`, () => {
      expect(buildSentence(input, ['thank you', 'how are you'])).toBe(expected)
    })
  }
})
