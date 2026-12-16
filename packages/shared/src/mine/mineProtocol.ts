import type { MineOre } from './constants'
import type { MineHitResult } from './mineRocks'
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

export const MINE_MSG = {
  /** client -> server: one pickaxe blow on a rock, with the sequence number of the command. */
  hit: 'mine-hit',
  /** server -> the hitter: the blow was applied (the doc already holds its energy, XP and ore). */
  hitApplied: 'mine-hit-applied',
} as const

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

/** A rock in the room's state: what it holds, where it stands and the blows it took from everyone. */
export interface MineRockView {
  ore: MineOre
  x: number
  y: number
  hits: number
  broken: boolean
}
