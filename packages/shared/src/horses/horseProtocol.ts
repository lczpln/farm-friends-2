import type { HorseId } from '../constants/horses'
import type { Vec2 } from '../iso/vector'
import type { EpochMs, HorsesState, PlayerDoc } from '../player/PlayerDoc'
import type { HorseRefusal } from './horses'
import type { StableRequest } from './stable'

/** What a player asks about their horse, on every map a horse may come into. */
export const HORSE_MSG = {
  /** client -> server: gets on the horse waiting beside them. */
  mount: 'horse-mount',
  /** client -> server: gets off where they are; `HorseDismount`. */
  dismount: 'horse-dismount',
  /** client -> server: blows the whistle for the one that waits somewhere. */
  whistle: 'horse-whistle',
  /** server -> client: `HorseReply`, to each of these. */
  result: 'horse-result',
} as const

export interface HorseDismount {
  /** What they get off for: they land on its side of the horse (looks only). */
  towards?: Vec2
}

export type HorseAction = 'mount' | 'dismount' | 'whistle'

/** At Guilherme's, in Vila do Sino. */
export const STABLE_MSG = {
  /** client -> server: `StableRequest`. */
  ask: 'stable-ask',
  /** server -> client: `StableReply`. */
  result: 'stable-result',
} as const

export interface StableReply {
  request: StableRequest
  doc: PlayerDoc
  serverTime: EpochMs
  refusal?: HorseRefusal
}

/**
 * Only the horses, never the whole doc: on the farm the client may be ahead of the server with its commands, and nothing
 * but these messages changes them.
 */
export interface HorseReply {
  action: HorseAction
  horses: HorsesState
  /** Where the farmer stands now. */
  x: number
  y: number
  refusal?: HorseRefusal
}

/** A horse waiting on the map, by its owner's player id (the Colyseus schema on the server mirrors this shape). */
export interface HorseView {
  horse: HorseId
  /** Its owner's name: everybody can tell whose horse it is, the owner playing or not (Lucas 2026-12-29). */
  owner: string
  x: number
  y: number
  facing: string
  /** When it was called here (server time), 0 when it was left here; whether it came out of the stable. */
  cameAt: number
  fromStable: boolean
}
