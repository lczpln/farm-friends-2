import {
  BRAZIL_UTC_OFFSET_MS,
  itemInfo,
  type ForgeTool,
  VILLAGE_NPCS,
  isVillageNpcId,
  UNLOCK,
  VILLAGE_NPC,
  type CharacterBody,
  type Letter,
  type MailEntry,
  type Parcel,
} from '@ff2/shared'
import { NEPHEW_WORD } from '../../constants/entry'
import { FORGE_TEXT } from '../../constants/forge'
import { toolTierIcon } from '../../constants/wilds'
import { LETTER_LOOK, LETTER_TEXT, unlockDetail } from '../../constants/mailbox'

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

/** Opening a parcel does not collect it. Its final pickup has its own date, unlike a gift. */
export function mailStamp(entry: MailEntry) {
  const at = entry.kind === 'order' ? entry.claimedAt : entry.readAt
  if (at == null) return undefined
  const date = letterDate(at)
  if (entry.kind === 'unlock') return { short: LETTER_TEXT.read, full: LETTER_TEXT.readStamp(date) }
  return entry.kind === 'order'
    ? { short: LETTER_TEXT.taken, full: LETTER_TEXT.takenOn(date) }
    : { short: LETTER_TEXT.collected, full: LETTER_TEXT.stamp(date) }
}

/** What a parcel shows: a forged tool has its tier's name and icon, and no count. */
export function parcelLook({ itemId, qty, tier }: Pick<Parcel, 'itemId' | 'qty' | 'tier'>): {
  icon: string
  name: string
  count?: number
} {
  if (tier === undefined) return { icon: itemId, name: itemInfo(itemId)!.name, count: qty }
  const tool = itemId as ForgeTool
  return { icon: toolTierIcon(tool, tier), name: FORGE_TEXT.toolAt(tool, tier) }
}

type News = Pick<Letter, 'from' | 'unlocks' | 'attachments'>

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

/** One list for the Cartas preview or the current page. */
export function letterNews(letter: News): string {
  if (letter.attachments?.length) {
    const first = letter.attachments[0]!
    if (letter.attachments.length === 1) {
      const { name, count } = parcelLook(first)
      return count === undefined ? name : LETTER_TEXT.order(name, count)
    }
    const pending = letter.attachments.filter((row) => row.claimedAt === undefined).length
    return pending && pending < letter.attachments.length
      ? LETTER_TEXT.pending(pending)
      : LETTER_TEXT.orders(letter.attachments.length)
  }
  if (letter.unlocks.length === 0) return LETTER_TEXT.plainLine
  const list = joinNews(letter.unlocks.map((id) => unlockDetail(id).name))
  if (letter.from === VILLAGE_NPC.patricia) return LETTER_TEXT.animals.replace('{lista}', list)
  if (letter.from === VILLAGE_NPC.cida) {
    const tools: string[] = []
    const recipes: string[] = []
    for (const id of letter.unlocks) {
      if (id === UNLOCK.mina) continue
      const names = id === UNLOCK.receitaMoedor || id === UNLOCK.receitaPrensa ? recipes : tools
      names.push(unlockDetail(id).name)
    }
    return [
      letter.unlocks.includes(UNLOCK.mina) && LETTER_TEXT.mine,
      tools.length && LETTER_TEXT.forge.replace('{lista}', joinNews(tools)),
      recipes.length && LETTER_TEXT.recipes.replace('{lista}', joinNews(recipes)),
    ]
      .filter(Boolean)
      .join(' ')
  }
  if (letter.from === VILLAGE_NPC.cedinho) {
    const [only] = letter.unlocks
    if (
      letter.unlocks.length === 1 &&
      (only === UNLOCK.casinha || only === UNLOCK.ponte || only === UNLOCK.estufa || only === UNLOCK.bica)
    ) {
      return LETTER_TEXT.repair.replace('{coisa}', list)
    }
    return LETTER_TEXT.build.replace('{lista}', list)
  }
  return LETTER_TEXT.news.replace('{lista}', list)
}

export function letterWords(letter: News, playerName: string | undefined, body: CharacterBody): LetterWords {
  if (letter.from === VILLAGE_NPC.patricia)
    return { lines: [LETTER_TEXT.sneeze, letterNews(letter)], signature: senderName(letter) }
  const greeting = playerName ? LETTER_TEXT.greeting.replace('{nome}', playerName) : LETTER_TEXT.greetingNoName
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
