import { REPUTATION_MAX, REPUTATION_MIN } from '../constants/player'
import { REPUTATION_DRIFT, REPUTATION_PERKS, REPUTATION_POINTS, REPUTATION_TITLE } from '../constants/reputation'
import { THEFT } from '../constants/theft'
import type { EpochMs, PlayerDoc, PlayerId } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'

/**
 * Reputation (#646). The doc keeps the score and the Brasília day it was last written; the daily drift is worked out
 * from that day whenever the score is read, so days away need no timer and are never counted twice. Always read it
 * with `reputationOf`, never from the doc. Only the server adds points.
 */

/** Points a bar this far from zero loses at midnight. */
export function dailyDrift(magnitude: number): number {
  const first = REPUTATION_DRIFT[0]!
  let points = first.points
  for (let i = 1; i < REPUTATION_DRIFT.length; i++) {
    const low = REPUTATION_DRIFT[i - 1]!
    const high = REPUTATION_DRIFT[i]!
    if (magnitude <= low.from) break
    const share = Math.min(1, (magnitude - low.from) / (high.from - low.from))
    points = Math.round(low.points + share * (high.points - low.points))
  }
  return Math.min(magnitude, points)
}

/** The score as it stands now, every midnight since it was written counted. */
export function reputationOf(doc: PlayerDoc, now: EpochMs): number {
  const side = Math.sign(doc.reputation)
  let magnitude = Math.abs(doc.reputation)
  for (let day = doc.reputationDay; day < brazilDay(now) && magnitude > 0; day++) magnitude -= dailyDrift(magnitude)
  return magnitude === 0 ? 0 : side * magnitude
}

/** Moves the score by `points`, held within the bar. */
export function addReputation(doc: PlayerDoc, points: number, now: EpochMs): void {
  const score = reputationOf(doc, now) + points
  doc.reputation = Math.max(REPUTATION_MIN, Math.min(REPUTATION_MAX, score))
  doc.reputationDay = brazilDay(now)
}

/** A gift reached `friendId`: it counts once per friend per Brasília day. */
export function creditGift(sender: PlayerDoc, friendId: PlayerId, now: EpochMs): void {
  const day = brazilDay(now)
  const { creditedToday } = sender.gifts
  if (creditedToday.day !== day) Object.assign(creditedToday, { day, ids: [] })
  if (creditedToday.ids.includes(friendId)) return
  creditedToday.ids.push(friendId)
  addReputation(sender, REPUTATION_POINTS.gift, now)
}

/** How full the Gente Boa side is, 0 to 1. */
export function goodShare(doc: PlayerDoc, now: EpochMs): number {
  return Math.max(0, reputationOf(doc, now)) / REPUTATION_MAX
}

/** How full the Malandro side is, 0 to 1. */
export function malandroShare(doc: PlayerDoc, now: EpochMs): number {
  return Math.max(0, reputationOf(doc, now) / REPUTATION_MIN)
}

export type ReputationTitle = 'topBad' | 'bad' | 'neutral' | 'good' | 'topGood'

export function reputationTitle(score: number): ReputationTitle {
  const magnitude = Math.abs(score)
  if (magnitude < REPUTATION_TITLE.side) return 'neutral'
  if (magnitude < REPUTATION_TITLE.top) return score < 0 ? 'bad' : 'good'
  return score < 0 ? 'topBad' : 'topGood'
}

/**
 * What `qty` of a shop good of this list price cost this player together, in whole réis. Rounded once, on the whole
 * purchase (Lucas 2026-12-26), or cheap goods lose their discount: never multiply the price of one by a quantity.
 */
export function shopPriceFor(doc: PlayerDoc, price: number, now: EpochMs, qty = 1): number {
  return Math.round(price * qty * (1 - REPUTATION_PERKS.shopDiscount * goodShare(doc, now)))
}

/** How long this thief's bar takes to fill: shorter the more Malandro, in tenths of a second. */
export function theftMsOf(thief: PlayerDoc, now: EpochMs): number {
  const { theftFastestMs, theftStepMs } = REPUTATION_PERKS
  const ms = THEFT.takeMs - (THEFT.takeMs - theftFastestMs) * malandroShare(thief, now)
  return Math.round(ms / theftStepMs) * theftStepMs
}

/** What a village order pays this player: its fixed pay plus the Gente Boa bonus, in whole réis. */
export function orderPayFor(doc: PlayerDoc, pay: number, now: EpochMs): number {
  return pay + Math.round(pay * REPUTATION_PERKS.orderBonus * goodShare(doc, now))
}
