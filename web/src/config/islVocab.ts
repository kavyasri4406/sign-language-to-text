import type { LetterInfo, WordInfo } from './vocab'

/**
 * Indian Sign Language (ISL) vocabulary.
 *
 * ISL fingerspelling is two-handed. Vowels follow the same pattern as BANZSL:
 * the dominant index finger touches a fingertip of the base hand (thumb = A,
 * index = E, middle = I, ring = O, little = U). Consonants are two-handed
 * shapes, a few with motion.
 *
 * There is no bundled ISL model: users teach SignBridge their own hands in the
 * Data Studio, and the model trains in the browser. Handshapes vary by region,
 * so every letter links to an ISLRTC video reference (see language.ts).
 *
 * Reference: Indian Sign Language Research and Training Centre (ISLRTC).
 */

export const ISL_LETTERS: LetterInfo[] = [
  { letter: 'A', tip: 'Dominant index finger touches the tip of your base-hand thumb.' },
  { letter: 'B', tip: 'Make a ring with thumb and index on each hand and touch the rings together side by side.' },
  { letter: 'C', tip: 'Dominant hand curves into a C shape, thumb below, fingers above.' },
  { letter: 'D', tip: 'Dominant thumb and index form a half circle against your upright base-hand index.' },
  { letter: 'E', tip: 'Dominant index finger touches the tip of your base-hand index finger.' },
  { letter: 'F', tip: 'Dominant index and middle fingers lie across the base-hand index and middle fingers.' },
  { letter: 'G', tip: 'Both hands make fists; rest the dominant fist on top of the base fist.' },
  { letter: 'H', tip: 'Dominant palm brushes across the open base palm.', motion: true },
  { letter: 'I', tip: 'Dominant index finger touches the tip of your base-hand middle finger.' },
  { letter: 'J', tip: 'Draw a J on the open base palm with your dominant index finger.', motion: true },
  { letter: 'K', tip: 'Bent dominant index finger rests on top of the base-hand index finger.' },
  { letter: 'L', tip: 'Dominant index finger lies flat across the open base palm.' },
  { letter: 'M', tip: 'Three dominant fingers rest on the open base palm.' },
  { letter: 'N', tip: 'Two dominant fingers rest on the open base palm.' },
  { letter: 'O', tip: 'Dominant index finger touches the tip of your base-hand ring finger.' },
  { letter: 'P', tip: 'Dominant thumb and index make a ring that touches the base-hand index finger.' },
  { letter: 'Q', tip: 'Dominant thumb and index make a ring that hooks under the base-hand fingers.' },
  { letter: 'R', tip: 'Curled dominant index finger rests on the open base palm.' },
  { letter: 'S', tip: 'Hook your two little fingers together.' },
  { letter: 'T', tip: 'Dominant index fingertip touches the side of the base hand.' },
  { letter: 'U', tip: 'Dominant index finger touches the tip of your base-hand little finger.' },
  { letter: 'V', tip: 'Dominant index and middle fingers form a V against the open base palm.' },
  { letter: 'W', tip: 'Interlock the fingers of both hands.' },
  { letter: 'X', tip: 'Cross the two index fingers in an X.' },
  { letter: 'Y', tip: 'Dominant index finger rests in the gap between the base thumb and index.' },
  { letter: 'Z', tip: 'Draw a Z on the open base palm with your dominant index finger.', motion: true },
]

/** No bundled ISL word-sign model yet. */
export const ISL_WORD_SIGNS: WordInfo[] = []
