import { fitsInBag } from '../inventory/bag'
import { addItem } from '../inventory/inventory'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { ReadMail } from './readMail'
import { FORGE_TOOLS, FORGE_UPGRADES } from '../constants/tools'
import type { EpochMs, Letter, PlayerDoc } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'
import type { VillageNpcId } from '../village/villageNpcs'

/**
 * The farm mailbox (#289, owner 2026-12-16, #198): when something opens in the village, the NPC who offers it writes
 * to the player. The letter waits in `pendingLetters` until Danilo's midnight round, which brings it to the mailbox
 * with the shipping payout, also while the player is away. The text is not stored: the client writes it from the
 * sender and the unlocks (#290), so it can be reworded later.
 */

/** What a letter can announce; each has its seal icon (`desbloqueio-<id>`, #291). Which unlocks write is #290. */
export const UNLOCK = {
  mina: 'mina',
  monjolo: 'monjolo',
  viveiro: 'viveiro',
  forno: 'forno',
  ponte: 'ponte',
  estufa: 'estufa',
  estufa4: 'estufa-4',
  estufa5: 'estufa-5',
  estacao: 'estacao',
  pluviometro: 'estacao-pluviometro',
  higrometro: 'estacao-higrometro',
  bica: 'bica',
  bica4: 'bica-4',
  bicaAll: 'bica-tudo',
  galinheiro: 'galinheiro',
  galinhas: 'galinhas',
  vacas: 'vacas',
  cabras: 'cabras',
  receitaMoedor: 'receita-moedor',
  receitaPrensa: 'receita-prensa',
  galinheiro8: 'galinheiro-8',
  galinheiro12: 'galinheiro-12',
  silo: 'silo',
  bancada: 'bancada',
  celeiro: 'celeiro',
  celeiro8: 'celeiro-8',
  celeiro12: 'celeiro-12',
  casinha: 'casinha',
  cozinha: 'cozinha',
} as const
export type BuildingUnlock = (typeof UNLOCK)[keyof typeof UNLOCK]

export const TOOL_LETTERS = FORGE_TOOLS.flatMap((tool) =>
  FORGE_UPGRADES[tool].map(({ level }, index) => ({
    level,
    tool,
    tier: index + 1,
    unlock: `${tool}-${index + 1}` as const,
  })),
)
export type UnlockId = BuildingUnlock | (typeof TOOL_LETTERS)[number]['unlock']
export const UNLOCK_IDS: readonly UnlockId[] = [...Object.values(UNLOCK), ...TOOL_LETTERS.map(({ unlock }) => unlock)]

export function isUnlockId(value: unknown): value is UnlockId {
  return typeof value === 'string' && (UNLOCK_IDS as readonly string[]).includes(value)
}

export const LETTER_KIND = { unlock: 'unlock', order: 'order' } as const
export type LetterKind = (typeof LETTER_KIND)[keyof typeof LETTER_KIND]

/** A seal shows at most this many unlock icons side by side (#291 draws seals for 1 to 4). */
export const LETTER_SEAL_MAX_ICONS = 4

/** An NPC has something to tell: it waits for the next midnight round. One unlock is never queued twice. */
export function queueLetter(doc: PlayerDoc, from: VillageNpcId, unlock: UnlockId, now: EpochMs): void {
  const queued = doc.pendingLetters.some((pending) => pending.from === from && pending.unlock === unlock)
  if (!queued) doc.pendingLetters.push({ from, unlock, queuedAt: now })
}

/** A midnight has passed since a letter was queued: Danilo has one to bring. */
export function areLettersDue(doc: PlayerDoc, now: EpochMs): boolean {
  const today = brazilDay(now)
  return doc.pendingLetters.some((pending) => brazilDay(pending.queuedAt) < today)
}

/**
 * Danilo's round puts in the mailbox every letter queued before the last midnight: one letter per NPC, with all they
 * opened since the last round. Returns the letters delivered now (none when nothing was due).
 */
export function deliverLetters(doc: PlayerDoc, now: EpochMs): Letter[] {
  const today = brazilDay(now)
  const due = doc.pendingLetters.filter((pending) => brazilDay(pending.queuedAt) < today)
  if (due.length === 0) return []
  doc.pendingLetters = doc.pendingLetters.filter((pending) => !due.includes(pending))
  const byNpc = new Map<VillageNpcId, UnlockId[]>()
  for (const pending of due) byNpc.set(pending.from, [...(byNpc.get(pending.from) ?? []), pending.unlock])
  const letters = [...byNpc].map(([from, unlocks]): Letter => ({
    id: `${today}-${from}`,
    from,
    kind: LETTER_KIND.unlock,
    unlocks,
    receivedAt: now,
    readAt: null,
  }))
  doc.mailbox.push(...letters)
  return letters
}

/** Whether a letter announces this unlock. */
export function letterOpens(letter: Letter, unlock: UnlockId): boolean {
  return letter.unlocks.includes(unlock)
}

function isUnreadMineLetter(letter: Letter): boolean {
  return letter.readAt === null && letterOpens(letter, UNLOCK.mina)
}

/** The letter that opens the mine waits unread in the mailbox (#184): the boarded mouth points the player to it. */
export function hasUnreadMineLetter(doc: PlayerDoc): boolean {
  return doc.mailbox.some(isUnreadMineLetter)
}

/** The letters not read yet, oldest first (the order they open in). */
export function unreadLetters(doc: PlayerDoc): Letter[] {
  return doc.mailbox.filter((letter) => letter.readAt === null)
}

export function hasUnreadLetters(doc: PlayerDoc): boolean {
  return doc.mailbox.some((letter) => letter.readAt === null)
}

/**
 * Marks a letter read; reading it again changes nothing. Reading the letter that opens the mine opens it (#184, owner
 * 2026-12-18: the letter, not the Nível alone). False when the mailbox has no such letter.
 */
export function readLetter(doc: PlayerDoc, id: string, now: EpochMs): boolean {
  const letter = doc.mailbox.find((kept) => kept.id === id)
  if (!letter) return false
  if (!letter.attachments) doc.mailbox.splice(doc.mailbox.indexOf(letter), 1)
  letter.readAt ??= now
  if (letterOpens(letter, UNLOCK.mina)) doc.mineOpenedAt ??= now
  return true
}

/** The kept letters, newest first ("Cartas"). */
export function lettersNewestFirst(doc: PlayerDoc): Letter[] {
  return [...doc.mailbox].reverse()
}

/** Group by the actual delivery day, even when several midnights passed between visits. */
export function deliverFishingOrders(doc: PlayerDoc, now: EpochMs): number {
  if (!doc.fishing.orders.length) return 0
  const today = brazilDay(now)
  const batches = new Map<number, typeof doc.fishing.orders>()
  for (const order of doc.fishing.orders) {
    if (order.day >= today) continue
    batches.set(order.day, [...(batches.get(order.day) ?? []), order])
  }
  for (const [day, attachments] of batches) {
    doc.mailbox.push({
      id: 'ana-orders-' + day,
      from: 'ana',
      kind: LETTER_KIND.order,
      unlocks: [],
      attachments,
      receivedAt: now,
      readAt: null,
    })
  }
  if (batches.size) doc.fishing.orders = doc.fishing.orders.filter((order) => order.day >= today)
  return batches.size
}

/** The client identifies the letter and optionally one item, never the quantity. As with gifts, check
 * the whole selection together before moving anything. Only the last pickup archives the envelope. */
export function claimOrder(doc: PlayerDoc, id: string, now: EpochMs, itemId?: string): ReadMail | FarmRefusal | null {
  const letter = doc.mailbox.find((entry) => entry.id === id)
  if (!letter?.attachments || letter.claimedAt !== undefined) return FARM_REFUSAL.noLetter
  const rows = letter.attachments.filter(
    (row) => row.claimedAt === undefined && (itemId === undefined || row.itemId === itemId),
  )
  if (!rows.length) return FARM_REFUSAL.noLetter
  if (!fitsInBag(doc, rows)) return FARM_REFUSAL.bagFull
  for (const row of rows) {
    addItem(doc.inventory, row.itemId, row.qty)
    row.claimedAt = now
  }
  letter.readAt ??= now
  if (letter.attachments.some((row) => row.claimedAt === undefined)) return null
  doc.mailbox.splice(doc.mailbox.indexOf(letter), 1)
  return { ...letter, readAt: letter.readAt, claimedAt: now }
}
