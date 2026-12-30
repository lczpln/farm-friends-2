import { validateDogName } from '../account/dogName'
import type { TheftScene } from '../village/theftLetters'
import { isTreeSeedId } from '../items/treeSeed'
import { treeForSapling, treeForFruit } from '../items/treeSapling'
import { isDish, type DishId } from '../constants/dishes'
import { isOvenProduct, type OvenProduct } from '../constants/oven'
import { isStoveProduct, type StoveProduct } from '../constants/stove'
import { GARDEN_STEPS } from '../farming/garden'
import { isMachineId, type MachineId } from '../constants/machines'
import { FENCE_BATCH_MAX, type FenceItemId } from '../constants/fence'
import { isFenceItem } from '../layout/fences'
import { isPlaceableId, type PlaceableId } from '../layout/decoration'
import { isPlannedBuildId, type PlannedBuildId } from '../constants/construction'
import { MAX_FIGHT_MS } from '../fishing/rhythm'
import type { EpochMs, FenceRun, GardenId, WildPlace } from '../player/PlayerDoc'
import type { AnimalTarget } from '../animals/animals'
import { isPressMilk } from './press'
import { PLACED_PIECE_FIRST_ID, type MoveRef } from '../layout/layout'
import { WORK_AREA_SHAPES, type WorkAreaShape } from '../constants/tools'
import type { AreaAxis, WorkArea } from '../farming/workArea'
import type { SoilWeather } from '../farming/soilWater'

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
  equipFishingGear: 'equipFishingGear',
  cast: 'cast',
  reel: 'reel',
  /** One blow of the foice or the machado on a wild map piece (weeds, a small tree, a stump). */
  cut: 'cut',
  /** Plants a tree seed from the bag on a free grass cell (#150). */
  plantTree: 'plantTree',
  /** Pays the garden gate's sign for the next fence step (#139): the fence grows one row or column. */
  growGarden: 'growGarden',
  /** Change the rate at the instant the farmer lies down or gets up. */
  deitar: 'deitar',
  acordar: 'acordar',
  /** The player read Danilo's note about the last midnight's payout. */
  readNote: 'readNote',
  /** "Pular" on Tio Cedinho's first-day tour (#137): the tour ends for good. */
  skipTour: 'skipTour',
  /** Puts a portion of racao in a hen's feeder or a barn animal's trough slot (#228, #241). */
  alimentar: 'alimentar',
  prensar: 'prensar',
  pegarQueijo: 'pegarQueijo',
  moer: 'moer',
  /** Takes the egg from a hen's nest (#228). */
  pegarOvo: 'pegarOvo',
  /** Stores racao from the bag in the silo (#228). */
  guardarNoSilo: 'guardarNoSilo',
  /** Milks a cow or goat of the barn (#241). */
  ordenhar: 'ordenhar',
  /** Opens a letter from the mailbox (#289): it counts as read. */
  readLetter: 'readLetter',
  openGift: 'openGift',
  claimOrder: 'claimOrder',
  /** Moves the Bolsa's stack at `index` into the Baú beside the house (#410). */
  guardarNoBau: 'guardarNoBau',
  /** Moves the Baú's stack at `index` into the Bolsa (#410). */
  pegarDoBau: 'pegarDoBau',
  /** "Guardar iguais" at the Baú: Bolsa stacks whose item and stars the Baú holds go there (#410). */
  guardarIguais: 'guardarIguais',
  /** Pays the Baú's next step (#409): it has more slots at once. */
  aumentarBau: 'aumentarBau',
  /** Moves a piece of the owner's farm to another spot (#257, edit mode). */
  mover: 'mover',
  bica: 'bica',
  assar: 'assar',
  /** Eats a dish from the Bolsa, the oven's or the stove's. */
  comerFornada: 'comerFornada',
  retirarFornada: 'retirarFornada',
  /** Puts a dish on the kitchen's stove (#803): the rules pick the ingredients in the Bolsa. */
  cozinhar: 'cozinhar',
  tirarDoFogao: 'tirarDoFogao',
  /** Pays the next step of the oven's queue of dishes, or of the stove's. */
  aumentarFilaDoForno: 'aumentarFilaDoForno',
  aumentarFilaDoFogao: 'aumentarFilaDoFogao',
  fazerMuda: 'fazerMuda',
  pegarMuda: 'pegarMuda',
  nameDog: 'nameDog',
  moerMilho: 'moerMilho',
  pegarFuba: 'pegarFuba',
  construirMaquina: 'construirMaquina',
  pegarMaquina: 'pegarMaquina',
  construir: 'construir',
  colocar: 'colocar',
  /** Lays runs of the decoration fence, or its gate, all at once. */
  cercar: 'cercar',
  /** Puts standing runs of the decoration fence back in the Bolsa. */
  guardarCerca: 'guardarCerca',
  guardar: 'guardar',
  /** Danilo's note about thefts while away was read (#191): its lines are gone. */
  readThefts: 'readThefts',
  readBuild: 'readBuild',
  /** The owner came home and the rested XP jar on the porch opens (#206). */
  openJar: 'openJar',
  /** Server only: the game sees the player (rested XP) and the shipping box is settled. */
  tick: 'tick',
  /** Server only: Danilo announced the payment at the box, before leaving the receipt. */
  announcePayout: 'announcePayout',
  /** Server only: a visiting friend's bar filled over the plot (u, v) and they took the harvest (#191). */
  robbed: 'robbed',
  /** Server only: a visiting friend threw good luck powder on the plant at (u, v) (#359). */
  blessed: 'blessed',
} as const
export type FarmCommandType = (typeof FARM_COMMAND)[keyof typeof FARM_COMMAND]

export interface CellCommand {
  type: typeof FARM_COMMAND.till | typeof FARM_COMMAND.water | typeof FARM_COMMAND.harvest
  u: number
  v: number
  /** The hoe's or the can's work area around (u, v) (#401); one plot when missing. Never on a harvest. */
  area?: WorkArea
  /** Only the server supplies this hour's qualifying rain when confirming a till. */
  rainAt?: EpochMs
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
  /** Where the float was thrown (tiles). Only the others' picture of the line reads it, no rule does. */
  float?: { x: number; y: number }
  /**
   * It rains over the water (#305): the fish bite sooner. Set by the server from its sky as it runs the cast; never
   * taken from a player's message (parsing drops it).
   */
  rain?: boolean
}

/** Ends the fight: when the player hooked (ms after the bite) and every tap (ms after the hook, in order). */
export interface ReelCommand {
  type: typeof FARM_COMMAND.reel
  hookMs: number
  taps: number[]
}

/** Puts a rod in the hand, or a bait on the hook (off it when it is there already). */
export interface EquipGearCommand {
  type: typeof FARM_COMMAND.equipFishingGear
  itemId: string
}

/** Strikes a wild piece of the farm map, named by its map piece id (the server knows what stands there). */
export interface CutCommand {
  type: typeof FARM_COMMAND.cut
  pieceId: number
  /** Cuts a planted fruit tree down for its sapling; without it the command only picks its ripe fruit. */
  fells?: true
}

/** Plants a tree seed on the grass cell (u, v) (#150); the server checks the room around it. */
export interface PlantTreeCommand {
  type: typeof FARM_COMMAND.plantTree
  /** What is planted when it is not the common tree seed: a fruit sapling or a big tree's seed. */
  sapling?: string
  u: number
  v: number
}

/** Pays the next fence step at the garden gate's sign (#139); the server knows the price and the Nível it needs. */
export type GrowGardenCommand = { type: typeof FARM_COMMAND.growGarden } & (
  { garden?: undefined; plots?: undefined } | { garden: GardenId; plots: number }
)

/** The player skipped Tio Cedinho's tour. */
export interface SkipTourCommand {
  type: typeof FARM_COMMAND.skipTour
}

/** Danilo's note was read (or he paid in person): the farm stops showing it. */
export interface ReadNoteCommand {
  type: typeof FARM_COMMAND.readNote | typeof FARM_COMMAND.readThefts
}

/** Opens the porch jar: the time away joins the rested XP pool (#206). */
export interface OpenJarCommand {
  type: typeof FARM_COMMAND.openJar
}

/** Feeds a hen of the coop or a cow or goat of the barn (#228, #241). */
export interface FeedCommand {
  type: typeof FARM_COMMAND.alimentar
  target: AnimalTarget
}

/** Takes the egg from a hen's nest (#228). */
export interface EggCommand {
  type: typeof FARM_COMMAND.pegarOvo
  hen: number
}

/** Moves a piece of the farm: its foot goes to `position` (tiles), snapped to whole tiles (#257). */
export interface MoveCommand {
  type: typeof FARM_COMMAND.mover
  piece: MoveRef
  position: { x: number; y: number }
}

/** Milks a cow or goat of the barn (#241). */
export interface MilkCommand {
  type: typeof FARM_COMMAND.ordenhar
  animal: number
}

/** Moves this many portions of racao from the bag into the silo, as many as fit (#228). */
export interface StoreInSiloCommand {
  type: typeof FARM_COMMAND.guardarNoSilo
  portions: number
}

/** Moves one stack between the Bolsa and the Baú (#410), by its place in the side it leaves. */
export interface ChestMoveCommand {
  type: typeof FARM_COMMAND.guardarNoBau | typeof FARM_COMMAND.pegarDoBau
  index: number
  /** Omit to move as much of the stack as fits. */
  qty?: number
}

export interface StoreMatchingCommand {
  type: typeof FARM_COMMAND.guardarIguais
}

/** Pays the Baú's next step (#409); the server knows its price and Nível. */
export interface GrowChestCommand {
  type: typeof FARM_COMMAND.aumentarBau
}

/** Takes the finished dish that started at `startedAt`, or, without it, all that are done and fit in the Bolsa. */
export type TakeDishesCommand =
  | { type: typeof FARM_COMMAND.retirarFornada; startedAt?: number }
  | { type: typeof FARM_COMMAND.tirarDoFogao; startedAt?: number }

/** Opens a kept letter by its id (#289). */
export interface ReadLetterCommand {
  type: typeof FARM_COMMAND.readLetter
  id: string
}

/** Time passes on the farm. It runs with nobody home too, so it never says that the player is here (#206). */
export interface TickCommand {
  type: typeof FARM_COMMAND.tick
  /** Where the farmers on the farm stand (tiles): nothing grows on them (#147). */
  farmers?: WildPlace[]
  /**
   * Letters due stay in the bag of Danilo, who is on the farm: he puts them in the mailbox himself after the box
   * (#289). Absent = delivered with the round, as for a player away.
   */
  holdLetters?: boolean
  /** An online pickup is under way. Leave the goods for Danilo until he reaches the box. */
  holdShipping?: boolean
  /** The weather of the hours since the farm was last settled, as the server read it for the farm's cell (#302). */
  soil?: SoilWeather
}

/** A friend harvested the owner's ripe plot (#191); `away`: the owner was not on the farm (Danilo's note). */
export interface RobbedCommand {
  type: typeof FARM_COMMAND.robbed
  /** Authoritative occupant of a selected nest or stall. Both absent for a plot. */
  hen?: number
  animal?: number
  u: number
  v: number
  /** The thief's character name. */
  thief: string
  away: boolean
  /** What the sky was like, as the server read it, for Danilo's letter. */
  sky?: TheftScene[]
}

/** A friend's good luck powder landed on the owner's plant (#359). */
export interface BlessedCommand {
  type: typeof FARM_COMMAND.blessed
  u: number
  v: number
  /** The friend's character name. */
  friend: string
  /** The owner was not on the farm: Danilo's note tells them who it was. */
  away: boolean
  /** What the sky was like, as the server read it, for Danilo's letter. */
  sky?: TheftScene[]
}

/** What a player may send. */
export type PlayerCommand =
  | CellCommand
  | PlantCommand
  | RefillCommand
  | StackCommand
  | BuySeedCommand
  | EquipGearCommand
  | CastCommand
  | ReelCommand
  | CutCommand
  | PlantTreeCommand
  | GrowGardenCommand
  | { type: typeof FARM_COMMAND.deitar }
  | { type: typeof FARM_COMMAND.acordar }
  | ReadNoteCommand
  | { type: typeof FARM_COMMAND.claimOrder; id: string; itemId?: string }
  | OpenJarCommand
  | SkipTourCommand
  | FeedCommand
  | { type: typeof FARM_COMMAND.prensar; press: number; milk: string; tier: number }
  | { type: typeof FARM_COMMAND.pegarQueijo; press: number }
  | { type: typeof FARM_COMMAND.moer; placed: number; item: 'milho' | 'capim' }
  | EggCommand
  | MilkCommand
  | MoveCommand
  | { type: typeof FARM_COMMAND.readBuild; startedAt: number }
  | EatCommand
  | { type: typeof FARM_COMMAND.assar; product: OvenProduct }
  | { type: typeof FARM_COMMAND.cozinhar; product: StoveProduct }
  | TakeDishesCommand
  | { type: typeof FARM_COMMAND.aumentarFilaDoForno }
  | { type: typeof FARM_COMMAND.aumentarFilaDoFogao }
  | { type: typeof FARM_COMMAND.nameDog; name: string }
  | { type: typeof FARM_COMMAND.moerMilho; quality: number }
  | { type: typeof FARM_COMMAND.fazerMuda; fruit: string; quality: number }
  | { type: typeof FARM_COMMAND.pegarMuda; sapling: string }
  | { type: typeof FARM_COMMAND.pegarFuba }
  | { type: typeof FARM_COMMAND.construirMaquina; machine: MachineId }
  | { type: typeof FARM_COMMAND.pegarMaquina }
  | { type: typeof FARM_COMMAND.bica; garden: GardenId; level: number }
  | { type: typeof FARM_COMMAND.construir; what: PlannedBuildId; position: MoveCommand['position'] | null }
  | { type: typeof FARM_COMMAND.colocar; decoration: PlaceableId; position: MoveCommand['position'] }
  | { type: typeof FARM_COMMAND.guardar; placed: number }
  | { type: typeof FARM_COMMAND.cercar; item: FenceItemId; runs: FenceRun[] }
  | { type: typeof FARM_COMMAND.guardarCerca; runs: FenceRun[] }
  | StoreInSiloCommand
  | ReadLetterCommand
  | { type: typeof FARM_COMMAND.openGift; id: string }
  | ChestMoveCommand
  | StoreMatchingCommand
  | GrowChestCommand
/** Everything that changes a doc, the server's own commands included. */
export type FarmCommand =
  PlayerCommand | TickCommand | RobbedCommand | BlessedCommand | { type: typeof FARM_COMMAND.announcePayout }

/** Commands aimed at a farm cell (the server checks the cell is in the field and within the farmer's reach). */
export type CellTargetCommand = CellCommand | PlantCommand

export function isCellCommand(command: FarmCommand): command is CellTargetCommand {
  return (
    command.type === FARM_COMMAND.till ||
    command.type === FARM_COMMAND.plant ||
    command.type === FARM_COMMAND.water ||
    command.type === FARM_COMMAND.harvest
  )
}

/** Eating a dish from the Bolsa. It is done anywhere (Lucas 2026-12-29). */
export interface EatCommand {
  type: typeof FARM_COMMAND.comerFornada
  product: DishId
  quality: number
}

/**
 * What a player may do on their own doc off their farm (#405), a friend's farm included: fish its water, change rod or
 * bait and eat.
 */
export type VisitorCommand = CastCommand | ReelCommand | EquipGearCommand | EatCommand

/** What only touches what the player carries: no map, and nothing going on there, has a say in it. */
export function isOwnThingsCommand(command: FarmCommand): command is EquipGearCommand | EatCommand {
  return command.type === FARM_COMMAND.equipFishingGear || command.type === FARM_COMMAND.comerFornada
}

export function isVisitorCommand(command: FarmCommand): command is VisitorCommand {
  return command.type === FARM_COMMAND.cast || command.type === FARM_COMMAND.reel || isOwnThingsCommand(command)
}

/** The longest item id a message may carry (ids are short slugs). */
const MAX_ID_LENGTH = 64
/** The most units one command may move (a bag stack never gets near it). */
const MAX_COMMAND_QTY = 9_999
const MAX_QUALITY = 3
/** No Bolsa or Baú holds this many stacks, not even an old over-limit Bolsa (#410). */
const MAX_STACK_INDEX = 999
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
    case FARM_COMMAND.water: {
      if (!isCell(raw.u) || !isCell(raw.v)) return null
      if (raw.area === undefined) return { type: raw.type, u: raw.u, v: raw.v }
      const area = parseWorkArea(raw.area)
      return area ? { type: raw.type, u: raw.u, v: raw.v, area } : null
    }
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
    case FARM_COMMAND.equipFishingGear:
      return isId(raw.itemId) ? { type: raw.type, itemId: raw.itemId } : null
    case FARM_COMMAND.cast: {
      const float = parsePosition(raw.float)
      return float ? { type: raw.type, float } : { type: raw.type }
    }
    case FARM_COMMAND.reel:
      return isHookMs(raw.hookMs) && isTaps(raw.taps)
        ? { type: raw.type, hookMs: raw.hookMs, taps: [...raw.taps] }
        : null
    case FARM_COMMAND.cut:
      return isPieceId(raw.pieceId)
        ? { type: raw.type, pieceId: raw.pieceId, ...(raw.fells === true && { fells: true }) }
        : null
    case FARM_COMMAND.plantTree:
      if (raw.sapling !== undefined && !treeForSapling(raw.sapling) && !isTreeSeedId(raw.sapling)) return null
      return isCell(raw.u) && isCell(raw.v)
        ? { type: raw.type, u: raw.u, v: raw.v, ...(typeof raw.sapling === 'string' && { sapling: raw.sapling }) }
        : null
    case FARM_COMMAND.construirMaquina:
      return isMachineId(raw.machine) ? { type: raw.type, machine: raw.machine } : null
    case FARM_COMMAND.comerFornada:
      return isQuality(raw.quality) && isDish(raw.product)
        ? { type: raw.type, product: raw.product, quality: raw.quality }
        : null
    case FARM_COMMAND.assar:
      return isOvenProduct(raw.product) ? { type: raw.type, product: raw.product } : null
    case FARM_COMMAND.cozinhar:
      return isStoveProduct(raw.product) ? { type: raw.type, product: raw.product } : null
    case FARM_COMMAND.nameDog: {
      if (typeof raw.name !== 'string') return null
      const checked = validateDogName(raw.name)
      return checked.ok ? { type: raw.type, name: checked.name } : null
    }
    case FARM_COMMAND.moerMilho:
      return isQuality(raw.quality) ? { type: raw.type, quality: raw.quality } : null
    case FARM_COMMAND.fazerMuda:
      return typeof raw.fruit === 'string' && treeForFruit(raw.fruit) && isQuality(raw.quality)
        ? { type: raw.type, fruit: raw.fruit, quality: raw.quality }
        : null
    case FARM_COMMAND.pegarMuda:
      return typeof raw.sapling === 'string' && treeForSapling(raw.sapling)
        ? { type: raw.type, sapling: raw.sapling }
        : null
    case FARM_COMMAND.retirarFornada:
    case FARM_COMMAND.tirarDoFogao: {
      const { type, startedAt } = raw
      if (startedAt === undefined) return { type }
      return typeof startedAt === 'number' && Number.isSafeInteger(startedAt) ? { type, startedAt } : null
    }
    case FARM_COMMAND.aumentarFilaDoForno:
    case FARM_COMMAND.aumentarFilaDoFogao:
    case FARM_COMMAND.pegarFuba:
    case FARM_COMMAND.pegarMaquina:
    case FARM_COMMAND.deitar:
    case FARM_COMMAND.acordar:
    case FARM_COMMAND.readNote:
    case FARM_COMMAND.readThefts:
    case FARM_COMMAND.openJar:
    case FARM_COMMAND.skipTour:
      return { type: raw.type }
    case FARM_COMMAND.growGarden:
      if (raw.garden === undefined && raw.plots === undefined) return { type: raw.type }
      if ((raw.garden !== 'first' && raw.garden !== 'second') || typeof raw.plots !== 'number') return null
      if (!GARDEN_STEPS.some((s) => s.plots === raw.plots)) return null
      return { type: raw.type, garden: raw.garden, plots: raw.plots }
    case FARM_COMMAND.alimentar: {
      const target = parseAnimalTarget(raw.target)
      return target ? { type: raw.type, target } : null
    }
    case FARM_COMMAND.prensar:
      return isWhole(raw.press, PLACED_PIECE_FIRST_ID, MAX_PLACED_ID) && isPressMilk(raw.milk) && isQuality(raw.tier)
        ? { type: raw.type, press: raw.press, milk: raw.milk, tier: raw.tier }
        : null
    case FARM_COMMAND.pegarQueijo:
      return isWhole(raw.press, PLACED_PIECE_FIRST_ID, MAX_PLACED_ID) ? { type: raw.type, press: raw.press } : null
    case FARM_COMMAND.moer:
      return isWhole(raw.placed, PLACED_PIECE_FIRST_ID, MAX_PLACED_ID) && (raw.item === 'milho' || raw.item === 'capim')
        ? { type: raw.type, item: raw.item, placed: raw.placed }
        : null
    case FARM_COMMAND.pegarOvo:
      return isAnimalId(raw.hen) ? { type: raw.type, hen: raw.hen } : null
    case FARM_COMMAND.ordenhar:
      return isAnimalId(raw.animal) ? { type: raw.type, animal: raw.animal } : null
    case FARM_COMMAND.readBuild:
      return typeof raw.startedAt === 'number' && Number.isSafeInteger(raw.startedAt)
        ? { type: raw.type, startedAt: raw.startedAt }
        : null
    case FARM_COMMAND.bica:
      return (raw.garden === 'first' || raw.garden === 'second') &&
        (raw.level === 1 || raw.level === 2 || raw.level === 3)
        ? { type: FARM_COMMAND.bica, garden: raw.garden, level: raw.level }
        : null
    case FARM_COMMAND.construir: {
      if (!isPlannedBuildId(raw.what)) return null
      if (raw.position === null) return { type: raw.type, what: raw.what, position: null }
      const position = parsePosition(raw.position)
      return position ? { type: raw.type, what: raw.what, position } : null
    }
    case FARM_COMMAND.colocar: {
      const position = parsePosition(raw.position)
      return isPlaceableId(raw.decoration) && position ? { type: raw.type, decoration: raw.decoration, position } : null
    }
    case FARM_COMMAND.guardar:
      return isWhole(raw.placed, PLACED_PIECE_FIRST_ID, MAX_PLACED_ID) ? { type: raw.type, placed: raw.placed } : null
    case FARM_COMMAND.cercar: {
      const runs = parseFenceRuns(raw.runs)
      return isFenceItem(raw.item) && runs ? { type: raw.type, item: raw.item, runs } : null
    }
    case FARM_COMMAND.guardarCerca: {
      const runs = parseFenceRuns(raw.runs)
      return runs ? { type: raw.type, runs } : null
    }
    case FARM_COMMAND.mover: {
      const piece = parseMoveRef(raw.piece)
      const position = parsePosition(raw.position)
      return piece && position ? { type: raw.type, piece, position } : null
    }
    case FARM_COMMAND.guardarNoSilo:
      return isQty(raw.portions) ? { type: raw.type, portions: raw.portions } : null
    case FARM_COMMAND.claimOrder:
      if (!isId(raw.id)) return null
      if (raw.itemId === undefined) return { type: raw.type, id: raw.id }
      return isId(raw.itemId) ? { type: raw.type, id: raw.id, itemId: raw.itemId } : null
    case FARM_COMMAND.openGift:
    case FARM_COMMAND.readLetter:
      return isId(raw.id) ? { type: raw.type, id: raw.id } : null
    case FARM_COMMAND.guardarNoBau:
    case FARM_COMMAND.pegarDoBau:
      if (!isStackIndex(raw.index)) return null
      if (raw.qty === undefined) return { type: raw.type, index: raw.index }
      return isQty(raw.qty) ? { type: raw.type, index: raw.index, qty: raw.qty } : null
    case FARM_COMMAND.guardarIguais:
    case FARM_COMMAND.aumentarBau:
      return { type: raw.type }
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
/** A stack's place in the Bolsa or the Baú; an old over-limit Bolsa may hold more than its slots (#410). */
const isStackIndex = (value: unknown): value is number => isWhole(value, 0, MAX_STACK_INDEX)
const isQuality = (value: unknown): value is number => isWhole(value, 0, MAX_QUALITY)
const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH

/** An animal's id is her index in the coop or the barn (12 of each at most). */
const MAX_ANIMAL_ID = 11

/** Tiled object ids are positive whole numbers. */
const MAX_PIECE_ID = 1_000_000
/** Placed pieces count up from PLACED_PIECE_FIRST_ID. */
const MAX_PLACED_ID = PLACED_PIECE_FIRST_ID + 1_000_000
const isAnimalId = (value: unknown): value is number => isWhole(value, 0, MAX_ANIMAL_ID)

/** Exactly one of `{ map: id }` (a Tiled piece), `{ placed: id }` or a garden (true for the original or 'second'). */
function parseMoveRef(raw: unknown): MoveRef | null {
  if (!isRecord(raw) || Object.keys(raw).length !== 1) return null
  if (raw.garden === 'second') return { garden: 'second' }
  if (raw.garden === true) return { garden: true }
  if (isPieceId(raw.map)) return { map: raw.map }
  if (isWhole(raw.placed, PLACED_PIECE_FIRST_ID, MAX_PLACED_ID)) return { placed: raw.placed }
  return null
}

/** The most tiles a position may lie off a map's corner: beyond it nothing fits anyway. */
const MAX_POSITION_TILES = 1000
const isTileCoordinate = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= MAX_POSITION_TILES

function parsePosition(raw: unknown): { x: number; y: number } | null {
  if (!isRecord(raw) || !isTileCoordinate(raw.x) || !isTileCoordinate(raw.y)) return null
  return { x: raw.x, y: raw.y }
}

/** The edges of a fence command; what stands or goes there is the rules' business, so nothing else is read. */
function parseFenceRuns(raw: unknown): FenceRun[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > FENCE_BATCH_MAX) return null
  const runs: FenceRun[] = []
  for (const run of raw) {
    if (!isRecord(run) || !isCell(run.u) || !isCell(run.v) || (run.dir !== 'u' && run.dir !== 'v')) return null
    runs.push({ u: run.u, v: run.v, dir: run.dir })
  }
  return runs
}

/** A work area: one of the shapes and an axis (#401). */
function parseWorkArea(raw: unknown): WorkArea | null {
  if (!isRecord(raw)) return null
  const shape = WORK_AREA_SHAPES.find((s) => s === raw.shape)
  const axis = raw.axis === 'u' || raw.axis === 'v' ? (raw.axis as AreaAxis) : undefined
  return shape && axis ? { shape: shape as WorkAreaShape, axis } : null
}

/** Exactly one of `{ coop: hen }` or `{ barn: animal }`. */
function parseAnimalTarget(raw: unknown): AnimalTarget | null {
  if (!isRecord(raw) || Object.keys(raw).length !== 1) return null
  if (isAnimalId(raw.coop)) return { coop: raw.coop }
  if (isAnimalId(raw.barn)) return { barn: raw.barn }
  return null
}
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

/** The decoration fence: laid with friends about, as nobody is ever shut in and whoever stands there steps off. */
export function isFenceCommand(command: FarmCommand): boolean {
  return command.type === FARM_COMMAND.cercar || command.type === FARM_COMMAND.guardarCerca
}

export function isLayoutCommand(command: FarmCommand): boolean {
  return (
    command.type === FARM_COMMAND.mover ||
    command.type === FARM_COMMAND.construir ||
    command.type === FARM_COMMAND.colocar ||
    command.type === FARM_COMMAND.guardar ||
    isFenceCommand(command)
  )
}
