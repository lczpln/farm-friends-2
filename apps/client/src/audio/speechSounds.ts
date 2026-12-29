import { SPEECH_SOUNDS, type SpeechSound } from '../constants/audio'

/** A word of a line that is heard as a sound: where it starts and how many characters it has, punctuation included. */
export interface SpokenSound {
  readonly start: number
  readonly length: number
  readonly sound: SpeechSound
}

const NOT_LETTERS = /[^\p{L}]+/gu

export function spokenSounds(line: string, sounds: readonly SpeechSound[] = SPEECH_SOUNDS): SpokenSound[] {
  return [...line.matchAll(/\S+/gu)].flatMap((match) => {
    const word = match[0].replace(NOT_LETTERS, '')
    const sound = sounds.find((candidate) => candidate.word.test(word))
    return sound ? [{ start: match.index, length: match[0].length, sound }] : []
  })
}

/** When each character of a typed line shows: at an even pace, but a word with a sound lasts as long as the sound. */
export class TypingPace {
  /** The time each character shows, in ms from the line's start. */
  private readonly showsAt: readonly number[]

  constructor(line: string, charMs: number) {
    const sounds = new Map(spokenSounds(line).map((spoken) => [spoken.start, spoken]))
    const showsAt: number[] = []
    let time = 0
    while (showsAt.length < line.length) {
      time += charMs
      const spoken = sounds.get(showsAt.length)
      if (!spoken) {
        showsAt.push(time)
        continue
      }
      for (let i = 0; i < spoken.length; i++) showsAt.push(time + (i * spoken.sound.ms) / spoken.length)
      time += spoken.sound.ms
    }
    this.showsAt = showsAt
  }

  /** When the last character shows. */
  get durationMs(): number {
    return this.showsAt.at(-1) ?? 0
  }

  /** How many characters show `ms` after the line started. */
  shownAt(ms: number): number {
    const next = this.showsAt.findIndex((at) => at > ms)
    return next === -1 ? this.showsAt.length : next
  }
}
