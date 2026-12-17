import { MAX_FIGHT_MS } from '../fishing/rhythm'
import type { WildPlace } from '../player/PlayerDoc'

/**
 * Farm commands: every change a player makes to their own doc, as plain JSON messages. The client runs a command at
 * once on its doc (prediction) and sends it; the server runs the same command on the truth (GameStore) and streams
 * what it applied back to the owner (see AppliedCommand). Rules stay in the `farming/` actions; this module only
 * names them, checks message shapes and dispatches.
 */

export const FARM_COMMAND = {
  till: 'till',
  plant: 'plant',
  water: 'water',
  harvest: 'harvest',
  refill: 'refill',
  ship: 'ship',
  unship: 'unship',
  buySeed: 'buySeed',
  cast: 'cast',
  reel: 'reel',
  /** One blow of the foice or the machado on a wild map piece (weeds, a small tree, a stump). */
  cut: 'cut',
  /** Pays the garden gate's sign for the next fence step (#139): the fence grows one row or column. */
  growGarden: 'growGarden',
  /** The player read Danilo's note about the last midnight's payout. */
  readNote: 'readNote',
  /** "Pular" on Tio Cedinho's first-day tour (#137): the tour ends for good. */
  skipTour: 'skipTour',
  /** Puts a portion of racao in a hen's feeder slot (#228). */
  alimentar: 'alimentar',
  /** Takes the egg from a hen's nest (#228). */
  pegarOvo: 'pegarOvo',
  /** Stores racao from the bag in the silo (#228). */
  guardarNoSilo: 'guardarNoSilo',
  /** Opens a letter from the mailbox (#289): it counts as read. */
  readLetter: 'readLetter',
  /** Server only: the game sees the player (rested XP) and the shipping box is settled. */
  tick: 'tick',
} as const
export type FarmCommandType = (typeof FARM_COMMAND)[keyof typeof FARM_COMMAND]

export interface CellCommand {
  type: typeof FARM_COMMAND.till | typeof FARM_COMMAND.water | typeof FARM_COMMAND.harvest
  u: number
  v: number
}

export interface PlantCommand {
  type: typeof FARM_COMMAND.plant
  u: number
  v: number
  seedId: string
}

export interface RefillCommand {
  type: typeof FARM_COMMAND.refill
}

export interface StackCommand {
  type: typeof FARM_COMMAND.ship | typeof FARM_COMMAND.unship
  itemId: string
  qty: number
  quality: number
}

/** Buys seeds from Tia Lurdinha's crate at the farm gate (#135): the basic ones, or a seed of the day while it lasts. */
export interface BuySeedCommand {
  type: typeof FARM_COMMAND.buySeed
  seedId: string
  qty: number
}

/** Casts the line into the farm's water (the server rolls the bite). */
export interface CastCommand {
  type: typeof FARM_COMMAND.cast
}

/** Ends the fight: when the player hooked (ms after the bite) and every tap (ms after the hook, in order). */
export interface ReelCommand {
  type: typeof FARM_COMMAND.reel
  hookMs: number
  taps: number[]
}

/** Strikes a wild piece of the farm map, named by its map piece id (the server knows what stands there). */
export interface CutCommand {
  type: typeof FARM_COMMAND.cut
  pieceId: number
}

/** Pays the next fence step at the garden gate's sign (#139); the server knows the price and the Nível it needs. */
export interface GrowGardenCommand {
  type: typeof FARM_COMMAND.growGarden
}

/** The player skipped Tio Cedinho's tour. */
export interface SkipTourCommand {
  type: typeof FARM_COMMAND.skipTour
}

/** Danilo's note was read (or he paid in person): the farm stops showing it. */
export interface ReadNoteCommand {
  type: typeof FARM_COMMAND.readNote
}

/** Names a hen of the coop (#228). */
export interface HenCommand {
  type: typeof FARM_COMMAND.alimentar | typeof FARM_COMMAND.pegarOvo
  hen: number
}

/** Moves this many portions of racao from the bag into the silo, as many as fit (#228). */
export interface StoreInSiloCommand {
  type: typeof FARM_COMMAND.guardarNoSilo
  portions: number
}

/** Opens a kept letter by its id (#289). */
export interface ReadLetterCommand {
  type: typeof FARM_COMMAND.readLetter
  id: string
}

export interface TickCommand {
  type: typeof FARM_COMMAND.tick
  /** Where the farmers on the farm stand (tiles): nothing grows on them (#147). */
  farmers?: WildPlace[]
  /**
   * Letters due stay in the bag of Danilo, who is on the farm: he puts them in the mailbox himself after the box
   * (#289). Absent = delivered with the round, as for a player away.
   */
  holdLetters?: boolean
}

/** What a player may send. */
export type PlayerCommand =
  | CellCommand
  | PlantCommand
  | RefillCommand
  | StackCommand
  | BuySeedCommand
  | CastCommand
  | ReelCommand
  | CutCommand
  | GrowGardenCommand
  | ReadNoteCommand
  | SkipTourCommand
  | HenCommand
  | StoreInSiloCommand
  | ReadLetterCommand
/** Everything that changes a doc, the server's own commands included. */
export type FarmCommand = PlayerCommand | TickCommand

/** Commands aimed at a farm cell (the server checks the cell is in the field and within the farmer's reach). */
export type CellTargetCommand = CellCommand | PlantCommand

export function isCellCommand(command: FarmCommand): command is CellTargetCommand {
  return 'u' in command
}

/** The longest item id a message may carry (ids are short slugs). */
const MAX_ID_LENGTH = 64
/** The most units one command may move (a bag stack never gets near it). */
const MAX_COMMAND_QTY = 9_999
const MAX_QUALITY = 3
/** A fight never needs more taps than this (MAX_FIGHT_MS at the fastest beat). */
const MAX_REEL_TAPS = 400
/** Map cells are small whole numbers. */
const MAX_CELL = 4_096

/**
 * Reads a command a player sent (untrusted JSON). Returns null for anything malformed or server-only; whether the
 * command is allowed is the rules' business, not this check's.
 */
export function parsePlayerCommand(raw: unknown): PlayerCommand | null {
  if (!isRecord(raw)) return null
  switch (raw.type) {
    case FARM_COMMAND.till:
    case FARM_COMMAND.water:
    case FARM_COMMAND.harvest:
      return isCell(raw.u) && isCell(raw.v) ? { type: raw.type, u: raw.u, v: raw.v } : null
    case FARM_COMMAND.plant:
      return isCell(raw.u) && isCell(raw.v) && isId(raw.seedId)
        ? { type: raw.type, u: raw.u, v: raw.v, seedId: raw.seedId }
        : null
    case FARM_COMMAND.refill:
      return { type: raw.type }
    case FARM_COMMAND.ship:
    case FARM_COMMAND.unship:
      return isId(raw.itemId) && isQty(raw.qty) && isQuality(raw.quality)
        ? { type: raw.type, itemId: raw.itemId, qty: raw.qty, quality: raw.quality }
        : null
    case FARM_COMMAND.buySeed:
      return isId(raw.seedId) && isQty(raw.qty) ? { type: raw.type, seedId: raw.seedId, qty: raw.qty } : null
    case FARM_COMMAND.cast:
      return { type: raw.type }
    case FARM_COMMAND.reel:
      return isHookMs(raw.hookMs) && isTaps(raw.taps)
        ? { type: raw.type, hookMs: raw.hookMs, taps: [...raw.taps] }
        : null
    case FARM_COMMAND.cut:
      return isPieceId(raw.pieceId) ? { type: raw.type, pieceId: raw.pieceId } : null
    case FARM_COMMAND.readNote:
    case FARM_COMMAND.skipTour:
    case FARM_COMMAND.growGarden:
      return { type: raw.type }
    case FARM_COMMAND.alimentar:
    case FARM_COMMAND.pegarOvo:
      return isHenId(raw.hen) ? { type: raw.type, hen: raw.hen } : null
    case FARM_COMMAND.guardarNoSilo:
      return isQty(raw.portions) ? { type: raw.type, portions: raw.portions } : null
    case FARM_COMMAND.readLetter:
      return isId(raw.id) ? { type: raw.type, id: raw.id } : null
    default:
      return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isWhole(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

const isCell = (value: unknown): value is number => isWhole(value, 0, MAX_CELL)
const isQty = (value: unknown): value is number => isWhole(value, 1, MAX_COMMAND_QTY)
const isQuality = (value: unknown): value is number => isWhole(value, 0, MAX_QUALITY)
const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH

/** A hen's id is her index in the coop (12 at most). */
const MAX_HEN_ID = 11

/** Tiled object ids are positive whole numbers. */
const MAX_PIECE_ID = 1_000_000
const isHenId = (value: unknown): value is number => isWhole(value, 0, MAX_HEN_ID)
const isPieceId = (value: unknown): value is number => isWhole(value, 1, MAX_PIECE_ID)

const isHookMs = (value: unknown): value is number => isWhole(value, -MAX_FIGHT_MS, MAX_FIGHT_MS)

/** Whole ms within the longest fight, never going back in time. */
function isTaps(value: unknown): value is number[] {
  if (!Array.isArray(value) || value.length > MAX_REEL_TAPS) return false
  let last = 0
  for (const tap of value) {
    if (!isWhole(tap, last, MAX_FIGHT_MS)) return false
    last = tap
  }
  return true
}
