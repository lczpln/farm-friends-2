import { letterOpens, queueLetter, UNLOCK } from '../mail/letters'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { VILLAGE_NPC } from '../village/villageNpcs'
import { isRiverOpen, RIVER_DOOR, RIVER_REFUSAL, type RiverRefusal } from '../river/riverRoad'
import { MINE_CART_STOPS, MINE_ENTRANCE_FLOOR, MINE_FLOORS, MINE_OPEN_LEVEL } from './constants'

/**
 * The way into A Lavra (#184): the mouth in a clearing past the Morro's bridge (Lucas 2026-12-26), boarded until the player reads
 * Dona Cida's letter, and the cart that takes them between the floors it stops at once they have reached them.
 */

/** The Morro's door in front of the mine's mouth. */
export const MINE_DOOR = 'para-mina'

/** The cart's piece on the floors' maps; standing by it is where the ride starts. */
export const MINE_CART_PIECE = 'mina-cacamba'

/** The `door` a cart ride is answered with (TRAVEL_MSG.traveled), so the client tells it from a map door. */
export const MINE_CART_DOOR = 'cacamba'

export const MINE_ENTRANCE_REFUSAL = {
  /** The mouth is still boarded: the mine letter has not been read. */
  boarded: 'mine-boarded',
  /** The cart does not stop there, or the player never reached that floor. */
  cartStop: 'cart-stop',
} as const
export type MineEntranceRefusal = (typeof MINE_ENTRANCE_REFUSAL)[keyof typeof MINE_ENTRANCE_REFUSAL]

/** Whether the mouth is open for this player: they read the letter that opens it (the Nível alone does not). */
export function isMineOpen(doc: PlayerDoc): boolean {
  return doc.mineOpenedAt !== null
}

/**
 * Dona Cida writes once the player reaches the mine's Nível (Lucas 2026-12-18, the first row of #290's table, here so
 * the mine can open before #290): queued for Danilo's next midnight round. Run by the farm's tick, so a player already
 * past the Nível when this shipped gets it at the next round too. Never twice: once queued, delivered, or read.
 */
export function queueMineLetter(doc: PlayerDoc, now: EpochMs): void {
  if (doc.progress.level < MINE_OPEN_LEVEL || wasMineLetterSent(doc)) return
  queueLetter(doc, VILLAGE_NPC.cida, UNLOCK.mina, now)
}

function wasMineLetterSent(doc: PlayerDoc): boolean {
  return (
    isMineOpen(doc) ||
    doc.pendingLetters.some((pending) => pending.unlock === UNLOCK.mina) ||
    doc.mailbox.some((letter) => letterOpens(letter, UNLOCK.mina))
  )
}

/**
 * Why the door may not be gone through by this player, or null. The mine's mouth waits for its letter; the farm's way
 * to the Rio da estrada waits for the bridge's repair (#275).
 */
export function doorRefusal(doc: PlayerDoc, door: string): MineEntranceRefusal | RiverRefusal | null {
  if (door === MINE_DOOR && !isMineOpen(doc)) return MINE_ENTRANCE_REFUSAL.boarded
  if (door === RIVER_DOOR && !isRiverOpen(doc)) return RIVER_REFUSAL.bridgeBroken
  return null
}

/** Through the mouth, the player starts on the first floor. */
export function enterMineByMouth(doc: PlayerDoc): void {
  reachFloor(doc, MINE_ENTRANCE_FLOOR)
}

/** The player now stands on this floor; the deepest reached grows with it. */
export function reachFloor(doc: PlayerDoc, floor: number): void {
  doc.mine.floor = floor
  doc.mine.deepest = Math.max(doc.mine.deepest, floor)
}

/** The cart's stops this player may ride to from `floor`: the ones they reached, other than where they are. */
export function cartStops(doc: PlayerDoc, floor: number): number[] {
  return MINE_CART_STOPS.filter((stop) => stop <= doc.mine.deepest && stop !== floor)
}

/** Why a cart ride from `floor` to `to` is refused, or null. Where the player stands is the room's check. */
export function checkCartRide(doc: PlayerDoc, floor: number, to: unknown): MineEntranceRefusal | null {
  const valid = typeof to === 'number' && Number.isInteger(to) && to >= 1 && to <= MINE_FLOORS
  if (!valid || !cartStops(doc, floor).includes(to)) return MINE_ENTRANCE_REFUSAL.cartStop
  return null
}
