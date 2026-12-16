import { schema, t, type SchemaType } from '@colyseus/schema'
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
    owner: t.boolean(),
    x: t.float32(),
    y: t.float32(),
    facing: t.string(),
    moving: t.boolean(),
  },
  'Farmer',
)
export type FarmerState = SchemaType<typeof FarmerState>

export const PlotState = schema(
  {
    tilled: t.boolean(),
    wet: t.boolean(),
    cropId: t.string(),
    stage: t.string(),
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
    moved: t.boolean(),
    u: t.float32(),
    v: t.float32(),
  },
  'WildView',
)
export type WildViewState = SchemaType<typeof WildViewState>

export const FarmRoomState = schema(
  {
    /** The farm's biome (visitors pick its ambience by it). */
    biome: t.string(),
    /** The farm's name (visitors see whose farm it is). */
    farmName: t.string(),
    /** The fenced garden's size (#139): visitors draw the owner's fence from it. */
    gardenCols: t.uint8(),
    gardenRows: t.uint8(),
    /** By session id. */
    farmers: t.map(FarmerState),
    /** By tileKey; only plots the owner worked. */
    plots: t.map(PlotState),
    /** By map piece id (only wild pieces the owner worked), and every thing that grew by itself. */
    wilds: t.map(WildViewState),
    /** Danilo, out on the farm while he collects the shipping box at midnight (`outside` false otherwise). */
    danilo: NpcState,
  },
  'FarmRoom',
)
export type FarmRoomState = SchemaType<typeof FarmRoomState>
