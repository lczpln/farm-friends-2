import { DIALOG_VOICE, type SpeechSound } from '../constants/audio'
import { spokenSounds } from './speechSounds'

/** A voice: one of the dialogue sounds, shifted by semitones for a speaker. */
export interface SpeechVoice {
  id: string
  semitones: number
  speed?: number
}

export type SpeechPlay = (id: string, semitones?: number, gain?: number) => void

/** One spoken syllable of a typed line: it sounds when letter `letter` (index into the line) appears. */
export interface Syllable {
  readonly letter: number
  readonly semitones: number
}

const LETTER = /\p{L}/u
const QUESTION_END = /\?\W*$/u

/**
 * Where a line's syllables fall and at what pitch (DIALOG_VOICE): spread over the letters of each word, never on a
 * space or a sign, in letter order. A word with a sound of its own (SPEECH_SOUNDS) has none.
 */
export function planSyllables(line: string, random: () => number = Math.random): Syllable[] {
  const words = [...line.matchAll(/\S+/gu)]
  const sounds = new Set(spokenSounds(line).map(({ start }) => start))
  const syllables: Syllable[] = []
  words.forEach((match, w) => {
    const word = match[0]
    const letters = [...word].flatMap((char, i) => (LETTER.test(char) ? [match.index + i] : []))
    if (letters.length === 0 || sounds.has(match.index)) return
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

/** What is heard when a letter appears: a syllable of the babble or the sound of a whole word. */
interface Cue {
  readonly letter: number
  readonly heard: number | SpeechSound
}

function planCues(line: string): Cue[] {
  const syllables = planSyllables(line).map(({ letter, semitones }) => ({ letter, heard: semitones }))
  const sounds = spokenSounds(line).map(({ start, sound }) => ({ letter: start, heard: sound }))
  return [...syllables, ...sounds].sort((a, b) => a.letter - b.letter)
}

/**
 * Voices a line as it types out: `reached(shown)` plays what falls on the letters that appeared since the last call.
 * A jump of many letters at once (the line skipped to its end) stays quiet.
 */
export class DialogVoice {
  private cues: Cue[] = []
  private next = 0

  /** `gain` scales all of it. */
  constructor(
    private readonly voice: SpeechVoice,
    private readonly play: SpeechPlay,
    private readonly gain = 1,
  ) {}

  startLine(line: string): void {
    this.cues = planCues(line)
    this.next = 0
  }

  reached(shown: number): void {
    const from = this.next
    while (this.next < this.cues.length && this.cues[this.next]!.letter < shown) this.next++
    const due = this.cues.slice(from, this.next)
    if (due.length === 0 || due.length > DIALOG_VOICE.maxDuePerFrame) return
    // One thing at a time: a word's sound is never lost to a syllable that came in the same frame.
    const { heard } = due.find((cue) => typeof cue.heard !== 'number') ?? due.at(-1)!
    if (typeof heard === 'number') this.play(this.voice.id, this.voice.semitones + heard, this.gain)
    else this.play(heard.id, undefined, this.gain * heard.gain)
  }
}
