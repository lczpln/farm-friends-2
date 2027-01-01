import { schema, t, type SchemaType } from '@colyseus/schema'
import { HorseState } from './HorseState'
import { NpcState } from './npcState'

/**
 * The farm room's render state (Colyseus schema): what every player in the room needs to draw, never rules. Field
 * names follow FarmerView and PlotView in @ff2/shared's farm room protocol.
 */
export const FarmerState = schema(
  {
    playerId: t.string(),
    name: t.string(),
    look: t.string(),
    tools: t.string(),
    cast: t.string(),
    owner: t.boolean(),
    area: t.string(),
    x: t.float32(),
    y: t.float32(),
    facing: t.string(),
    moving: t.boolean(),
    riding: t.string(),
  },
  'Farmer',
)
export type FarmerState = SchemaType<typeof FarmerState>

export const PlotState = schema(
  {
    tilled: t.boolean(),
    water: t.uint8(),
    cropId: t.string(),
    stage: t.string(),
    /** A visiting friend can take this crop once ripe (#191). */
    spare: t.boolean(),
    /** It has a friend's good luck powder on it (#359). */
    lucky: t.boolean(),
  },
  'Plot',
)
export type PlotState = SchemaType<typeof PlotState>

/**
 * A wild piece the owner has worked: what stands there and where (tiles; `moved` false means the map's own spot). A
 * thing that grew by itself (#147, key from GROWN_WILD_FIRST_ID up) has no map piece: its stage is its frame.
 */
export const WildViewState = schema(
  {
    /** The frame standing there, '' for clear ground. */
    stage: t.string(),
    /** The blows struck on it. */
    hits: t.uint8(),
    moved: t.boolean(),
    u: t.float32(),
    v: t.float32(),
  },
  'WildView',
)
export type WildViewState = SchemaType<typeof WildViewState>

/** One hen of the coop (#228): visitors see whether her feeder has her portion and which egg waits in her nest. */
export const HenViewState = schema(
  {
    fed: t.boolean(),
    /** The egg's quality tier in her nest, or -1 for an empty nest. */
    egg: t.int8(),
  },
  'HenView',
)
export type HenViewState = SchemaType<typeof HenViewState>

/** One cow or goat of the barn (#241): visitors see her stall, whether her trough is full and the milk she has. */
export const BarnAnimalViewState = schema(
  {
    /** `vaca` or `cabra`. */
    kind: t.string(),
    stall: t.uint8(),
    fed: t.boolean(),
    /** The waiting milk's quality tier, or -1 for none. */
    milk: t.int8(),
  },
  'BarnAnimalView',
)
export type BarnAnimalViewState = SchemaType<typeof BarnAnimalViewState>

export const FarmRoomState = schema(
  {
    /** The farm's biome (visitors pick its ambience by it). */
    biome: t.string(),
    /** The farm's name (visitors see whose farm it is). */
    farmName: t.string(),
    /** The fenced garden's size (#139): visitors draw the owner's fence from it. */
    gardenCols: t.uint8(),
    gardenRows: t.uint8(),
    /** The owner's FarmLayout as JSON (#257): visitors lay the farm's pieces out from it. */
    layout: t.string(),
    /** The owner's machines of `PROCESSORS` as JSON (`ProcessorView[]`): visitors see them at work. */
    machines: t.string(),
    arrumando: t.boolean(),
    radios: t.map('boolean'),
    /** The owner's RepairsView as JSON (#272): visitors draw each repair piece in the owner's state. */
    repairs: t.string(),
    /** Friends may take from the owner's ripe plots now (#191). */
    robbable: t.boolean(),
    theftsSuffered: t.number(),
    theftCeiling: t.number(),
    theftLimit: t.boolean(),
    /** Plants that took good luck powder today (#359). */
    luckReceived: t.uint8(),
    thieves: t.map('boolean'),
    /** By session id. */
    farmers: t.map(FarmerState),
    /** The owner's horse while it waits in the yard, by their player id (#888). */
    horses: t.map(HorseState),
    /** The coop's hens in order (empty until the coop is built, #228). */
    hens: t.array(HenViewState),
    /** The barn's cows and goats in order (empty until the barn is built, #241). */
    barnAnimals: t.array(BarnAnimalViewState),
    /** By tileKey; only plots the owner worked. */
    plots: t.map(PlotState),
    estufaPlots: t.map(PlotState),
    /** By map piece id (only wild pieces the owner worked), and every thing that grew by itself. */
    wilds: t.map(WildViewState),
    /** The owner's RockMark list as JSON: visitors see where rocks broke in the last day. */
    rockMarks: t.string(),
    /** Danilo, out on the farm while he collects the shipping box at midnight (`outside` false otherwise). */
    danilo: NpcState,
    /** Running Build as JSON, including its helpers and completion time (#447). */
    job: t.string(),
  },
  'FarmRoom',
)
export type FarmRoomState = SchemaType<typeof FarmRoomState>
