/**
 * Turn a stream of recognised signs ("want go home") into a readable English
 * sentence ("I want to go home."). Sign languages drop words English needs
 * (subjects, "to", articles), so this restores the common ones with a few
 * small, predictable rules. It runs instantly in the browser with no model,
 * and unknown words pass through unchanged.
 */

const GREETINGS: Record<string, string> = {
  hello: 'Hello!',
  hi: 'Hi!',
  'thank you': 'Thank you!',
  thanks: 'Thanks!',
  'how are you': 'How are you?',
  sorry: 'Sorry.',
  yes: 'Yes.',
  no: 'No.',
  bye: 'Bye!',
  goodbye: 'Goodbye!',
}

const VERBS = new Set([
  'want', 'need', 'like', 'love', 'go', 'eat', 'drink', 'help', 'work', 'stop',
  'learn', 'sleep', 'play', 'read', 'write', 'come', 'see', 'know', 'have', 'feel',
])
/** Verbs that take "to" before a following verb: "want to go". */
const TO_VERBS = new Set(['want', 'need', 'like', 'love'])
/** Words that are also nouns, so "need help" / "want work" stay as they are. */
const NOUN_TOO = new Set(['help', 'work'])
const ADJECTIVES = new Set(['good', 'bad', 'happy', 'sad', 'hungry', 'thirsty', 'tired', 'sick', 'hot', 'cold'])
const PEOPLE = new Set(['friend', 'family', 'mother', 'father', 'teacher', 'brother', 'sister'])
/** Places, with the phrase used after "go". */
const PLACES: Record<string, string> = {
  home: 'home',
  school: 'to school',
  work: 'to work',
  bathroom: 'to the bathroom',
  hospital: 'to the hospital',
  shop: 'to the shop',
}

/**
 * Split recognised text into sign tokens. Multi-word labels ("thank you")
 * stay together, and repeats of the same sign in a row are dropped (a held
 * sign can be recognised twice).
 */
export function tokenize(text: string, multiWordLabels: string[] = []): string[] {
  let rest = ` ${text.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim()} `
  const placeholders: string[] = []
  const labels = [...multiWordLabels, ...Object.keys(GREETINGS)]
    .filter((l) => l.includes(' '))
    .sort((a, b) => b.length - a.length)
  for (const label of labels) {
    const needle = ` ${label} `
    while (rest.includes(needle)) {
      placeholders.push(label)
      rest = rest.replace(needle, ` \u0000${placeholders.length - 1} `)
    }
  }
  const tokens = rest
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((t) => (t.startsWith('\u0000') ? placeholders[Number(t.slice(1))] : t))
  return tokens.filter((t, i) => t !== tokens[i - 1])
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Build one clause (no greetings) into a sentence. */
function buildClause(tokens: string[]): string {
  let please = false
  const words = tokens.filter((t) => {
    if (t === 'please') {
      please = true
      return false
    }
    return true
  })
  if (words.length === 0) return please ? 'Please.' : ''

  // Lone urgent words.
  if (words.length === 1 && (words[0] === 'help' || words[0] === 'stop')) {
    return please ? `${capitalise(words[0])}, please!` : `${capitalise(words[0])}!`
  }

  // "friend good" → "The friend is good." / "my family happy" handled below.
  if (words.length === 2 && ADJECTIVES.has(words[1]) && !VERBS.has(words[0])) {
    const subject = PEOPLE.has(words[0]) ? `My ${words[0]}` : `The ${words[0]}`
    return `${subject} is ${words[1]}.`
  }

  const out: string[] = []
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    const prev = words[i - 1]
    if (VERBS.has(w) && prev && TO_VERBS.has(prev) && !(NOUN_TOO.has(w) && i === words.length - 1)) {
      out.push('to', w)
    } else if (prev === 'go' && PLACES[w]) {
      out.push(PLACES[w])
    } else if (PEOPLE.has(w) && prev && VERBS.has(prev)) {
      out.push('my', w)
    } else {
      out.push(w)
    }
  }

  const request = please && VERBS.has(words[0]) && !TO_VERBS.has(words[0])
  if (request) return `Please ${out.join(' ')}.`
  if (VERBS.has(words[0])) out.unshift('I')
  const sentence = capitalise(out.join(' '))
  return please ? `${sentence}, please.` : `${sentence}.`
}

/**
 * Turn recognised signs into readable English. Greetings become their own
 * short sentences; the words between them become clauses.
 */
export function buildSentence(text: string, multiWordLabels: string[] = []): string {
  const tokens = tokenize(text, multiWordLabels)
  const parts: string[] = []
  let clause: string[] = []
  const flush = () => {
    const s = buildClause(clause)
    if (s) parts.push(s)
    clause = []
  }
  for (const t of tokens) {
    if (GREETINGS[t]) {
      flush()
      parts.push(GREETINGS[t])
    } else {
      clause.push(t)
    }
  }
  flush()
  return parts.join(' ')
}
