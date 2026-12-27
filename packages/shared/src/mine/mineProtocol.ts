import type { MineOre, MineRockSize } from './constants'
import type { MineHitResult } from './mineRocks'
import type { PassageHitResult } from './passage'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'

/**
 * A Lavra's room messages (#179). The mine is a map where everyone meets, like the village, and the first shared map
 * that takes commands. Walking, the clock and doors use the village's messages (FARM_MSG, TRAVEL_MSG); the doc and
 * refusals use the farm's (FARM_MSG.doc, FARM_MSG.refused), so a client answers them the same way.
 */

/** The mine room's type; one room per floor (and per copy when full). */
export const MINE_ROOM_NAME = 'mine'
/** HTTP route that hands out a seat on a floor of the mine (the session cookie says who). */
export const MINE_ROOM_JOIN_PATH = '/api/rooms/mine'

/**
 * A seat request on the mine. `floor`: dev-login servers only (#180), the floor to play on (1 to 30) until the stairs
 * (#183) and the cart (#184) take players down; elsewhere every miner starts on the first floor.
 */
export interface JoinMineRequest {
  floor?: number
}

export const MINE_MSG = {
  /** client -> server: one pickaxe blow on a rock, with the sequence number of the command. */
  hit: 'mine-hit',
  /** server -> the hitter: the blow was applied (the doc already holds its energy, XP and ore). */
  hitApplied: 'mine-hit-applied',
  /** client -> server: one pickaxe blow on the floor's passage rock (#183), on the same sequence as rock blows. */
  passageHit: 'mine-passage-hit',
  /** server -> the hitter: the passage blow was applied (the doc holds its energy and XP). */
  passageHitApplied: 'mine-passage-hit-applied',
  /** client -> server: down the open stair to the next floor; answered with TRAVEL_MSG.traveled. */
  descend: 'mine-descend',
  /** client -> server: ride the cart to one of its stops the player reached (#184); answered with TRAVEL_MSG.traveled. */
  cart: 'mine-cart',
  /** client -> server: a tap rang a crystal of the wall; the others on the floor hear it as a deed. */
  ring: 'mine-ring',
  /** server -> only the player whose three taps woke the wall, with the last crystal's id. */
  echo: 'mine-echo',
} as const

/** The crystal rung, by its id on the floor's map. */
export interface MineRingRequest {
  pieceId: number
}

/** A cart ride: the floor to ride to. */
export interface MineCartRequest {
  to: number
}

/** The `door` a step down the stair is answered with (TRAVEL_MSG.traveled), so the client tells it from a map door. */
export const MINE_STAIR_DOOR = 'escada-abaixo'

export interface MinePassageHitRequest {
  seq: number
}

export interface MinePassageHitAppliedReply {
  seq: number
  result: PassageHitResult
  doc: PlayerDoc
  serverTime: EpochMs
}

/**
 * The floor's passage rock in the room's state (render data): whether the floor has one (not the deepest), where it
 * stands, everyone's blows today, whether the stair is open and how many players struck it in the last
 * PASSAGE_HITTERS_MS (the bar's "3 batendo").
 */
export interface MinePassageView {
  here: boolean
  x: number
  y: number
  hits: number
  open: boolean
  hitters: number
}

/** A player counts as hitting the passage rock this long after their last blow. */
export const PASSAGE_HITTERS_MS = 3000

export interface MineHitRequest {
  seq: number
  rockId: number
}

export interface MineHitAppliedReply {
  seq: number
  result: MineHitResult
  doc: PlayerDoc
  serverTime: EpochMs
}

/** A rock in the room's state: what it holds and where it stands (the player's own blows are in their doc). */
export interface MineRockView {
  ore: MineOre
  size: MineRockSize
  x: number
  y: number
}
