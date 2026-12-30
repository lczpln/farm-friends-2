import {
  championshipNews,
  BRAZIL_UTC_OFFSET_MS,
  LETTER_NEWS,
  letterNews,
  parcelName,
  type ForgeTool,
  VILLAGE_NPCS,
  isVillageNpcId,
  UNLOCK,
  VILLAGE_NPC,
  type CharacterBody,
  type Letter,
  type LetterNews,
  type MailEntry,
  type Parcel,
} from '@ff2/shared'
import { NEPHEW_WORD } from '../../constants/entry'
import { toolTierIcon } from '../../constants/wilds'
import { LETTER_LOOK, LETTER_TEXT } from '../../constants/mailbox'

/** What a letter shows: its lines of text and the sender's name for the signature. */
export interface LetterWords {
  lines: string[]
  signature: string
}

/** The sender's name, from the NPC table (a sender no longer in it signs with their id). */
export function senderName(letter: Pick<Letter, 'from'>): string {
  return isVillageNpcId(letter.from) ? VILLAGE_NPCS[letter.from].name : letter.from
}

/** Whether its stamp says something was taken out of it, rather than that it was read. */
export function isCollected(entry: MailEntry): boolean {
  return entry.kind === 'gift' || !!entry.attachments
}

/** Opening a parcel does not collect it. Its final pickup has its own date, unlike a gift. */
export function mailStamp(entry: MailEntry) {
  const at = 'attachments' in entry && entry.attachments ? entry.claimedAt : entry.readAt
  if (at == null) return undefined
  const date = letterDate(at)
  if (!isCollected(entry)) return { short: LETTER_TEXT.read, full: LETTER_TEXT.readStamp(date) }
  return entry.kind !== 'gift'
    ? { short: LETTER_TEXT.taken, full: LETTER_TEXT.takenOn(date) }
    : { short: LETTER_TEXT.collected, full: LETTER_TEXT.stamp(date) }
}

/** What a parcel shows: a forged tool has its tier's name and icon, and no count. */
export function parcelLook(parcel: Pick<Parcel, 'itemId' | 'qty' | 'tier'>): {
  icon: string
  name: string
  count?: number
} {
  const { itemId, qty, tier } = parcel
  const name = parcelName(parcel)
  if (tier === undefined) return { icon: itemId, name, count: qty }
  return { icon: toolTierIcon(itemId as ForgeTool, tier), name }
}

/** One envelope per sender. Give the mine its own page and keep each pair of seals with its news. */
export function letterPages(letter: Letter): Letter[] {
  const others = letter.unlocks.filter((id) => id !== UNLOCK.mina)
  const pages: Letter[] = []
  if (letter.unlocks.includes(UNLOCK.mina)) pages.push({ ...letter, unlocks: [UNLOCK.mina] })
  for (let i = 0; i < others.length; i += LETTER_LOOK.newsPerPage) {
    pages.push({ ...letter, unlocks: others.slice(i, i + LETTER_LOOK.newsPerPage) })
  }
  return pages.length ? pages : [letter]
}

export function letterWords(letter: LetterNews, playerName: string | undefined, body: CharacterBody): LetterWords {
  if (letter.from === VILLAGE_NPC.patricia)
    return { lines: [LETTER_NEWS.sneeze, letterNews(letter)], signature: senderName(letter) }
  const greeting = playerName ? LETTER_TEXT.greeting.replace('{nome}', playerName) : LETTER_TEXT.greetingNoName
  if (letter.championship)
    return {
      lines: [greeting, ...championshipNews(letter.championship, !!letter.attachments)],
      signature: senderName(letter),
    }
  const uncle = letter.from === VILLAGE_NPC.cedinho
  const lines = [
    uncle ? LETTER_TEXT.uncle.replace('{sobrinho}', NEPHEW_WORD[body]) : greeting,
    (letter.attachments ? LETTER_TEXT.arrived : '') + letterNews(letter),
  ]
  if (uncle) lines.push(LETTER_TEXT.visitShop)
  if (letter.from === VILLAGE_NPC.cida && letter.unlocks.some((id) => id !== UNLOCK.mina))
    lines.push(LETTER_TEXT.visitForge)
  return { lines, signature: senderName(letter) }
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
