import { DIALOG_VOICE } from '../constants/audio'

/** One spoken syllable of a typed line: it sounds when letter `letter` (index into the line) appears. */
export interface Syllable {
  readonly letter: number
  readonly semitones: number
}

const LETTER = /\p{L}/u
const QUESTION_END = /\?\W*$/u

/**
 * Where a line's syllables fall and at what pitch (DIALOG_VOICE): spread over the letters of each word, never on a
 * space or a sign, in letter order.
 */
export function planSyllables(line: string, random: () => number = Math.random): Syllable[] {
  const words = [...line.matchAll(/\S+/gu)]
  const syllables: Syllable[] = []
  words.forEach((match, w) => {
    const word = match[0]
    const letters = [...word].flatMap((char, i) => (LETTER.test(char) ? [match.index + i] : []))
    if (letters.length === 0) return
    const count = Math.max(1, Math.round(letters.length / DIALOG_VOICE.lettersPerSyllable))
    const last = w === words.length - 1
    const question = last && QUESTION_END.test(word)
    const wordPitch =
      (random() * 2 - 1) * DIALOG_VOICE.wordSpread -
      (w / words.length) * DIALOG_VOICE.lineFall +
      (w === 0 ? DIALOG_VOICE.firstWordLift : 0)
    for (let i = 0; i < count; i++) {
      const rise = question ? (i / Math.max(1, count - 1)) * DIALOG_VOICE.questionRise : 0
      const fall = last && !question ? -(i / count) * DIALOG_VOICE.endFall : 0
      const letter = letters[Math.floor((i * letters.length) / count)]!
      syllables.push({ letter, semitones: wordPitch + rise + fall })
    }
  })
  return syllables
}

/**
 * Voices a line as it types out: `reached(shown)` plays the syllables whose letters have appeared since the last call.
 * A jump of many letters at once (the line skipped to its end) stays quiet.
 */
export class DialogVoice {
  private syllables: Syllable[] = []
  private next = 0

  constructor(private readonly speak: (semitones: number) => void) {}

  startLine(line: string): void {
    this.syllables = planSyllables(line)
    this.next = 0
  }

  reached(shown: number): void {
    let due = 0
    let semitones = 0
    while (this.next < this.syllables.length && this.syllables[this.next]!.letter < shown) {
      semitones = this.syllables[this.next]!.semitones
      this.next++
      due++
    }
    if (due > 0 && due <= DIALOG_VOICE.maxDuePerFrame) this.speak(semitones)
  }
}
