import { finishWorks } from '../builds/finishWorks'
import { cloneDoc, type EpochMs, type Letter, type PlayerDoc, type WaitingGift } from '../player/PlayerDoc'
import { bringMail } from './bringMail'

/** What waits in the mailbox for a player who is away, and they have not seen. */
export interface WaitingMail {
  letters: Letter[]
  gifts: WaitingGift[]
}

/** All the mail that came since the player last played. */
export function waitingMail(doc: PlayerDoc, now: EpochMs): WaitingMail {
  return { letters: unseenLetters(mailboxAt(doc, now), doc, 0), gifts: unseenGifts(doc) }
}

/** Whether letters came at this round of the mail (`lastMailRound`). */
export function lettersCameAt(doc: PlayerDoc, round: EpochMs): boolean {
  const before = round - 1
  return unseenLetters(mailboxAt(doc, before, round), doc, before).length > 0
}

/**
 * The mailbox as the farm would find it, settled at each of these times. A farm with nobody on it stands still, so its
 * letters only enter the doc on the next visit: this works on a copy and leaves that to the farm.
 */
function mailboxAt(doc: PlayerDoc, ...times: EpochMs[]): Letter[] {
  const { builds, pendingLetters, fishing, forge } = doc
  const { orders, championshipMail = [] } = fishing
  const queues = [builds, pendingLetters, orders, championshipMail, forge.orders, forge.smelts, forge.crafts]
  if (!queues.some((due) => due.length)) return doc.mailbox
  const copy = cloneDoc(doc)
  for (const at of times) {
    finishWorks(copy, at)
    bringMail(copy, at)
  }
  return copy.mailbox
}

function unseenLetters(mailbox: readonly Letter[], doc: PlayerDoc, since: EpochMs): Letter[] {
  const after = Math.max(since, doc.progress.seenAt ?? 0)
  return mailbox.filter((letter) => letter.readAt === null && letter.receivedAt > after)
}

/** A gift is told in the game as soon as its receiver plays. */
function unseenGifts(doc: PlayerDoc): WaitingGift[] {
  return doc.gifts.waiting.filter((gift) => gift.toldAt === null)
}
