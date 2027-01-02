import type { ToolId } from '../player/PlayerDoc'
import type { HorseId } from '../constants/horses'
import type { ReactionId } from '../constants/reactions'
import type { RepairId } from '../constants/repairs'
import { isFarmMapFile, type FarmMapFile } from '../maps/mapIds'
import type { AppliedCommand } from '../commands/applied'
import type { PlayerCommand } from '../commands/farmCommand'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { SoilWater } from '../ground/constants'

/**
 * The farm room's messages (Colyseus, M3). One room per farm: the owner and visitors see each other walk; only the
 * owner sends farm commands. The room state (positions, plots) is render data; the owner's doc travels as messages
 * to the owner alone.
 */

/** Accepted help goes to the whole farm. A refusal goes only to the visitor. */
export type BuildHelp = { refusal: string } | { name: string; startedAt: number }

/** The room type players join; one room per farm (filtered by owner). */
export const FARM_ROOM_NAME = 'farm'
/** HTTP route that hands out a seat in a farm room (the session cookie says who). */
export const FARM_ROOM_JOIN_PATH = '/api/rooms/farm'

/** Dev-login servers only (Lucas, 2026-12-15): `POST { offsetMs }` moves the server's game clock; 404 elsewhere. */
export const DEV_CLOCK_PATH = '/api/dev/clock'
/** Path prefix of the rooms' WebSocket connections on the game server. */
export const ROOMS_WS_PATH = '/rooms'

/** How often the client reports its position while walking, in ms (~10 Hz). */
export const MOVE_SEND_INTERVAL_MS = 100

/** Whole points gained on the HUD after regeneration and the energy cap. */
export interface LightningNotice {
  energy: number
}

export const FARM_MSG = {
  /** Server -> struck player only, followed by the updated doc. */
  lightning: 'lightning',
  petDog: 'carinho-cao',
  uncoverPlaque: 'virar-placa',
  bica: 'bica',
  /** Owner -> server -> owner: claim a visible crossing for this evening. Only an accepted claim is echoed. */
  werewolf: 'lobisomem',
  sawCap: 'saw-vane-cap',
  readCauso: 'read-causo',
  /** client -> server: change rod or bait from the Bolsa (`EquipFishingGearRequest`), on every map. */
  equipFishingGear: 'equip-fishing-gear',
  /** server -> client: the doc after changing, buying or ordering fishing gear, or why not (`FishingGearReply`). */
  fishingGearResult: 'fishing-gear-result',
  /** client -> server: eat a dish from the Bolsa (`EatRequest`), on every map; the farm and the river use the command. */
  eat: 'eat',
  /** server -> client: the doc after eating, or why not (`EatReply`). */
  eaten: 'eaten',
  /** client -> server: a sticker over my farmer (`ReactRequest`), on every map; the others see it as a deed. */
  react: 'react',
  sawWerewolf: 'saw-werewolf',
  readInvitation: 'read-rehearsal-invitation',
  /** client -> server: where my character is. */
  move: 'move',
  beginEdit: 'comecarMover',
  cancelEdit: 'cancelarMover',
  editDenied: 'visita',
  /** client -> server: a farm command (owner only). */
  command: 'cmd',
  /** client -> server -> client: clock sync. */
  time: 'time',
  /** server -> player: their own whole doc (on joining and on reconnecting; a visitor's HUD reads theirs). */
  doc: 'doc',
  /** server -> owner: a command the server applied, in order. */
  applied: 'applied',
  /** server -> owner: a command the server refused, with the doc to start again from. */
  refused: 'refused',
  /** server -> client: your reported position was not allowed; you are here. */
  correct: 'correct',
  /** server -> everyone on the farm: Danilo says something on his midnight round. */
  danilo: 'danilo',
  /** server -> owner: a visitor came onto the farm or left it (`VisitorNotice`, #169). */
  visitor: 'visitor',
  /** server -> everyone in a room: the sky at the room's point (`SkyMessage`, #300), on joining and when it changes. */
  sky: 'sky',
  /** server -> player, on every map: what the instruments on their own farm read (`GaugesMessage`, #306), on joining and every new hour. */
  gauges: 'gauges',
  /** client -> server: a visiting friend starts taking a ripe harvest (`StealRequest`, #191). */
  steal: 'steal',
  /** client -> server: a visiting friend throws good luck powder on a plant (`LuckRequest`, #359). */
  throwLuck: 'throw-luck',
  /** server -> that friend: why it was not thrown (`LuckRefused`). */
  luckRefused: 'luck-refused',
  helpBuild: 'helpBuild',
  buildHelp: 'buildHelp',
  /** client -> server: the owner tapped a thief in the act (`CatchThiefRequest`, #191). */
  catchThief: 'catch-thief',
  /** server -> everyone on the farm: how a theft goes (`TheftNotice`, #191). */
  theft: 'theft',
  /** server -> everyone else in the same area: what a player just did (`DeedNotice`). */
  deed: 'deed',
  /**
   * client -> server: the owner sets about a command that takes a while (`PlayerCommand`), for the others to see it from
   * its start. Looks only: nothing changes until the command itself comes.
   */
  setsAbout: 'sets-about',
  /** client -> server: the fish is on my hook (looks only: the reel decides). */
  hooked: 'hooked',
  /** server -> the others on the map: how somebody's line came in (`LineEnd`). */
  lineEnd: 'line-end',
} as const

/** What `FARM_MSG.react` carries. */
export interface ReactRequest {
  reaction: ReactionId
}

/**
 * How a theft goes (#191): `started` (the bar starts filling), `done` (the harvest is taken), `stopped` (the thief moved,
 * left or the plot changed), `caught` (the owner tapped them); `refused` goes to the thief alone, with why.
 */
export const THEFT_EVENT = {
  started: 'started',
  done: 'done',
  stopped: 'stopped',
  caught: 'caught',
  refused: 'refused',
} as const
export type TheftEvent = (typeof THEFT_EVENT)[keyof typeof THEFT_EVENT]

export interface LuckRequest {
  u: number
  v: number
}
export interface LuckRefused {
  refusal: string
}

/** A plot, a nest, a stall or a planted fruit tree (its `wilds` key). */
export type StealRequest = { u: number; v: number } | { nest: number } | { stall: number } | { tree: number }

export interface CatchThiefRequest {
  /** The thief's seat (their key in the room's `farmers`). */
  sessionId: string
}

export interface TheftNotice {
  /** Scene that owns these coordinates, even when the player switches rooms before delivery. */
  area: string
  /** A completed theft was recovered, as opposed to an interrupted attempt. */
  recovered?: 'bag' | 'full'
  qty?: number
  waitMs?: number
  event: TheftEvent
  /** The thief's seat and character name. */
  sessionId: string
  name: string
  /** Plot cell, the cell a fruit tree stands in, or exact nest or stall centre. */
  u: number
  v: number
  /** `done`: what was taken and its stars. */
  itemId?: string
  quality?: number
  /** `started`: how long the bar takes to fill (shorter for a Malandro, #646). */
  takeMs?: number
  /** `refused`: why not. */
  refusal?: string
}

/** What a visitor did, told to the owner while they are on the farm (#169). */
export const VISITOR_EVENT = { arrived: 'arrived', waiting: 'waiting', left: 'left' } as const
export type VisitorEvent = (typeof VISITOR_EVENT)[keyof typeof VISITOR_EVENT]

export interface VisitorNotice {
  event: VisitorEvent
  /** The visitor's character name. */
  name: string
}

/** The refusal for a command the server could not read (no seq is used up by it). */
export const MALFORMED_COMMAND_REFUSAL = 'malformed-command'

/**
 * Close codes the farm room ends a seat with (WebSocket application range 4000-4999). Codes Colyseus treats as a
 * dropped connection make the client reconnect on its own; these end the seat for good.
 */
export const FARM_CLOSE = {
  /** The owner opened the farm somewhere else (another tab or device): this seat stops, without reconnecting. */
  replaced: 4101,
} as const

export interface JoinFarmRequest {
  /** Visit the farm with this name instead of one's own: a friend's (#167); dev builds may visit any farm. */
  visit?: string
  /**
   * Dev-login builds only (Lucas, 2026-12-11): scripted checks start the owner on this free ground point of their own
   * farm (tiles), instead of walking there from the spawn first.
   */
  startAt?: { x: number; y: number }
  /** Dev login only: comma-separated display pieces, or 30 for the animation benchmark. */
  decorations?: string
  /**
   * Dev-login builds only (Lucas, 2026-12-15): start the owner at this Nível (with no XP into it) and/or this many
   * réis, to test what a Nível or a purse unlocks without playing for days; `letter` (#289) has Tio Cedinho write
   * about that unlock as if before the last midnight, so the joining round puts it in the mailbox; `tiers` gives the
   * forge's tools and the rod that tier (#401 work areas, #420 the metal in hand), as the forge or Ana's shop would;
   * `items` puts these in the Bolsa (the carpentry's wood and stone, #273); `repairs` sets those repairs as done (#275);
   * `jarHours` has so many hours away waiting in the jar on the porch, with no bonus left from before (#206); `horse` starts them
   * riding that horse, theirs from then on (#888).
   */
  startAs?: {
    level?: number
    reis?: number
    letter?: string
    tiers?: Partial<Record<ToolId, number>>
    items?: Record<string, number>
    /** Repairs already done, by level (the bridge to the Rio da estrada, #275). */
    repairs?: Partial<Record<RepairId, number>>
    jarHours?: number
    horse?: HorseId
  }
  /** Dev-login builds only (#137): start the owner past Tio Cedinho's first-day tour (scripted checks). */
  skipTour?: boolean
  /**
   * Dev-login builds only (#180): put the player in the mine, at the foot of the way down, before the mine's mouth in
   * the village exists (#184); the answer then names the mine's map and the client opens it.
   */
  startInMine?: boolean
}

/**
 * The answer to a farm seat request: the seat (Colyseus' reservation, passed on untouched) and which farm map the
 * farm is played on (its biome's: rio farms have a stream), so the client lays the same ground the server checks.
 */
export interface FarmSeatReply<Seat = unknown> {
  resumeVisit?: string
  seat: Seat
  farmMap: FarmMapFile
}

export function isFarmSeatReply(value: unknown): value is FarmSeatReply {
  if (!value || typeof value !== 'object') return false
  const reply = value as Partial<FarmSeatReply>
  return reply.seat !== undefined && isFarmMapFile(reply.farmMap)
}

export interface MoveMessage {
  x: number
  y: number
  /** Facing name (iso/facing). */
  facing: string
  moving: boolean
}

export interface CommandMessage {
  seq: number
  command: PlayerCommand
}

export interface TimeRequest {
  clientTime: number
}

export interface TimeReply {
  clientTime: number
  serverTime: EpochMs
}

export interface DocMessage {
  doc: PlayerDoc
  serverTime: EpochMs
  /**
   * The last command sequence number this seat's server took (0 before any): the doc already holds it and every
   * command before it. After a reconnect the owner sends again only what came later.
   */
  answeredSeq: number
}

export type AppliedMessage = AppliedCommand

export interface RefusedMessage {
  seq: number
  refusal: string
  doc: PlayerDoc
  serverTime: EpochMs
}

/**
 * Danilo speaks (DANILO_LINES): `greet` when he comes in (`index` picks the line), `paid` at the box with what he paid
 * (the owner's coins fly then), `empty` when the box had already been settled, `letters` once he put letters in the
 * mailbox (#289; the owner's doc already has them).
 */
export interface DaniloSaidMessage {
  line: 'greet' | 'paid' | 'empty' | 'letters'
  index: number
  reis: number
}

export interface CorrectMessage {
  x: number
  y: number
}

/** The farm room's own fields in its state (Colyseus schema on the server mirrors this shape). */
export interface FarmRoomView {
  /** The farm's biome (a visitor's ambience). */
  biome: string
  /** The farm's name (a visitor's "Visitando" line). */
  farmName: string
  /** The fenced garden's size (#139): visitors draw the owner's fence from it. */
  gardenCols: number
  gardenRows: number
  /** The owner's FarmLayout as JSON (#257); read it with parseFarmLayout. */
  layout: string
  /** The owner's machines of `PROCESSORS` as JSON (`ProcessorView[]`): what each is at. */
  machines: string
  arrumando: boolean
  /** Placed radios playing in this room, including those started before a guest arrived. */
  radios: ReadonlyMap<string, boolean>
  /** The owner's RepairsView as JSON (#272): each repair piece in the owner's state. */
  repairs: string
  /** Running Build as JSON, or "null" when no job is running (#447). */
  job: string
  /** Friends may take from the owner's ripe plots now: at the required level and under the day's cap (#191). */
  robbable: boolean
  theftLimit?: boolean
  /** Thefts the farm suffered today and its ceiling from what it can produce (#651). */
  theftsSuffered?: number
  theftCeiling?: number
  /** Plants of the farm that took good luck powder today (#359). */
  luckReceived?: number
  /** Session id to whether a marked visitor can still be caught. */
  thieves?: Map<string, boolean>
}

/** The room's render state as the client reads it (Colyseus schema on the server mirrors this shape). */
export interface FarmerView {
  area?: string
  playerId: string
  name: string
  /** CharacterLook as JSON. */
  look: string
  /** Their tools' tiers as JSON: others see them in their hands at work. */
  tools: string
  /** Their line while it is in the water (CastView as JSON), else ''. */
  cast: string
  owner: boolean
  x: number
  y: number
  facing: string
  moving: boolean
  /** The horse they are on (HorseId, #888), or '' on foot. */
  riding: string
}

export interface PlotView {
  tilled: boolean
  /** How wet it shows (SoilWater: dry, drying or wet). */
  water: SoilWater
  /** '' when empty. */
  cropId: string
  /** The crop's stage name (its atelier frame suffix), '' when empty. */
  stage: string
  /** A visitor may take this crop once ripe, including crops that yield a single unit. */
  spare: boolean
  /** It has a friend's good luck powder on it (#359). */
  lucky: boolean
}
