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
  ponte: 'ponte',
  estufa: 'estufa',
  bica: 'bica',
  galinheiro: 'galinheiro',
  silo: 'silo',
  bancada: 'bancada',
  celeiro: 'celeiro',
  cerca: 'cerca',
} as const
export type UnlockId = (typeof UNLOCK)[keyof typeof UNLOCK]
export const UNLOCK_IDS: readonly UnlockId[] = Object.values(UNLOCK)

export function isUnlockId(value: unknown): value is UnlockId {
  return typeof value === 'string' && (UNLOCK_IDS as readonly string[]).includes(value)
}

export const LETTER_KIND = { unlock: 'unlock' } as const
export type LetterKind = (typeof LETTER_KIND)[keyof typeof LETTER_KIND]

/** The mailbox keeps this many letters; older ones drop (#289, my default). */
export const MAILBOX_KEEP = 20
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
  if (doc.mailbox.length > MAILBOX_KEEP) doc.mailbox.splice(0, doc.mailbox.length - MAILBOX_KEEP)
  return letters
}

/** The letters not read yet, oldest first (the order they open in). */
export function unreadLetters(doc: PlayerDoc): Letter[] {
  return doc.mailbox.filter((letter) => letter.readAt === null)
}

export function hasUnreadLetters(doc: PlayerDoc): boolean {
  return doc.mailbox.some((letter) => letter.readAt === null)
}

/** Marks a letter read; reading it again changes nothing. False when the mailbox has no such letter. */
export function readLetter(doc: PlayerDoc, id: string, now: EpochMs): boolean {
  const letter = doc.mailbox.find((kept) => kept.id === id)
  if (!letter) return false
  letter.readAt ??= now
  return true
}

/** The kept letters, newest first ("Cartas"). */
export function lettersNewestFirst(doc: PlayerDoc): Letter[] {
  return [...doc.mailbox].reverse()
}
