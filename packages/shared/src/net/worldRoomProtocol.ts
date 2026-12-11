import type { MapId } from '../maps/mapIds'

/**
 * Moving between maps (M4): the farm gate leads to Vila do Sino and back. The server decides: the client asks to go
 * through a door, the room checks the player stands at it, writes where they arrive into their doc, and answers.
 * Only then does the client leave one room and join the other.
 */

/** The village's room type; one village for everyone, split into copies of at most VILLAGE_ROOM_MAX_PLAYERS. */
export const VILLAGE_ROOM_NAME = 'village'
/** HTTP route that hands out a seat in a copy of the village with room (the session cookie says who). */
export const VILLAGE_ROOM_JOIN_PATH = '/api/rooms/village'
/** Players per village copy, all of them visible (Lucas, 2026-12-07: "se for 30, dá pra ver 30"). */
export const VILLAGE_ROOM_MAX_PLAYERS = 30

export const TRAVEL_MSG = {
  /** client -> server: let me go through this door. */
  travel: 'travel',
  /** server -> client: the answer; when allowed, the doc already says the player is on the other map. */
  traveled: 'traveled',
} as const

export interface TravelRequest {
  door: string
}

export interface TravelReply {
  door: string
  /** The map the player is now on, or null when refused (not at the door). */
  mapId: MapId | null
}

/**
 * A room join route answers this instead of a seat when the player's doc says they are on another map (they left
 * the game in the village, say): the client opens that map instead. A normal answer, not an error.
 */
export interface OnOtherMapReply {
  onMap: MapId
}

export function isOnOtherMapReply(value: unknown): value is OnOtherMapReply {
  return typeof value === 'object' && value !== null && 'onMap' in value && typeof value.onMap === 'string'
}

/** The village's people (stage 4): talking to one. */
export const VILLAGE_MSG = {
  /** client -> server: talk to this NPC (the player walked up to them). */
  talk: 'npc-talk',
  /** server -> client: what they said, or why not. */
  said: 'npc-said',
} as const

export interface NpcTalkRequest {
  npc: string
}

export interface NpcSaidReply {
  npc: string
  /** Index into the NPC's NPC_LINES; `asleep` while they are in for the night; `far` when the player is out of reach. */
  line: number | 'asleep' | 'far'
}

/** An NPC in the village room's state: drawn like a player (same fields), plus whether they are out of doors. */
export interface NpcView {
  name: string
  /** CharacterLook as JSON. */
  look: string
  x: number
  y: number
  facing: string
  moving: boolean
  /** False while they are inside their home (night): not drawn. */
  outside: boolean
}
