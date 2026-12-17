import { BRAZIL_UTC_OFFSET_MS, VILLAGE_NPCS, isVillageNpcId, type Letter } from '@ff2/shared'
import { LETTER_TEXT, UNLOCK_NEWS } from '../../constants/mailbox'

/** What a letter shows: its lines of text and the sender's name for the signature. */
export interface LetterWords {
  lines: string[]
  signature: string
}

/** "a", "a e b", "a, b e c". */
function joinNews(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')}${LETTER_TEXT.and}${parts.at(-1)}`
}

/** The sender's name, from the NPC table (a sender no longer in it signs with their id). */
export function senderName(letter: Pick<Letter, 'from'>): string {
  return isVillageNpcId(letter.from) ? VILLAGE_NPCS[letter.from].name : letter.from
}

/** The news sentence: every unlock of the letter in one line, or the plain line when its seal is empty. */
export function letterNews(letter: Pick<Letter, 'unlocks'>): string {
  if (letter.unlocks.length === 0) return LETTER_TEXT.plainLine
  return LETTER_TEXT.news.replace('{lista}', joinNews(letter.unlocks.map((unlock) => UNLOCK_NEWS[unlock])))
}

/** The letter's words (#289; the NPCs' own texts come with #290), addressed to the player by name when known. */
export function letterWords(letter: Pick<Letter, 'from' | 'unlocks'>, playerName: string | undefined): LetterWords {
  const greeting = playerName ? LETTER_TEXT.greeting.replace('{nome}', playerName) : LETTER_TEXT.greetingNoName
  return { lines: [greeting, letterNews(letter), LETTER_TEXT.signOff], signature: senderName(letter) }
}

/** The longest start of `line` (with "..." when cut: the label font has no ellipsis glyph) whose `measure` fits `width`; the whole line when it fits. */
export function cutToWidth(line: string, width: number, measure: (candidate: string) => number): string {
  if (measure(line) <= width) return line
  for (let end = line.length - 1; end > 0; end--) {
    const candidate = `${line.slice(0, end).trimEnd()}...`
    if (measure(candidate) <= width) return candidate
  }
  return measure('...') <= width ? '...' : ''
}

/** The day a letter came, "dd/mm" in Brasília (fixed UTC-3). */
export function letterDate(receivedAt: number): string {
  const brasilia = new Date(receivedAt + BRAZIL_UTC_OFFSET_MS)
  const day = String(brasilia.getUTCDate()).padStart(2, '0')
  const month = String(brasilia.getUTCMonth() + 1).padStart(2, '0')
  return `${day}/${month}`
}
