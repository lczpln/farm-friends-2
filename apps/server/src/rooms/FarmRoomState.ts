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

export const FarmRoomState = schema(
  {
    /** The farm's biome (visitors pick its ambience by it). */
    biome: t.string(),
    /** The farm's name (visitors see whose farm it is). */
    farmName: t.string(),
    /** By session id. */
    farmers: t.map(FarmerState),
    /** By tileKey; only plots the owner worked. */
    plots: t.map(PlotState),
    /** By map piece id; only wild pieces the owner cut: the frame standing there, '' for clear ground. */
    wilds: t.map('string'),
    /** Danilo, out on the farm while he collects the shipping box at midnight (`outside` false otherwise). */
    danilo: NpcState,
  },
  'FarmRoom',
)
export type FarmRoomState = SchemaType<typeof FarmRoomState>
