import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'

/**
 * A rock on a mine floor: what it holds and where it stands, the same for everyone (render data). Whether it is broken
 * is each player's own: their doc's `mine` day says which rocks they broke.
 */
export const MineRockState = schema(
  {
    ore: t.string(),
    x: t.float32(),
    y: t.float32(),
  },
  'MineRock',
)
export type MineRockState = SchemaType<typeof MineRockState>

/** A mine floor copy's render state: the players on it (same fields as on a farm) and its rocks. */
export const MineRoomState = schema(
  {
    /** The floor (1 to 15): the client lays the map of its band (shared mineMapFileOfFloor). */
    floor: t.uint8(),
    /** By session id. */
    farmers: t.map(FarmerState),
    /** By rock id. */
    rocks: t.map(MineRockState),
  },
  'MineRoom',
)
export type MineRoomState = SchemaType<typeof MineRoomState>
