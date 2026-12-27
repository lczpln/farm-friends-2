import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'

/**
 * A rock on a mine floor: what it holds and where it stands, the same for everyone (render data). Whether it is broken
 * is each player's own: their doc's `mine` day says which rocks they broke.
 */
export const MineRockState = schema(
  {
    ore: t.string(),
    /** Small or big (shared MINE_ROCK_SIZE). */
    size: t.string(),
    x: t.float32(),
    y: t.float32(),
  },
  'MineRock',
)
export type MineRockState = SchemaType<typeof MineRockState>

/**
 * The floor's passage rock (#183), the same for every copy of the floor: where it stands (`here` false on the deepest
 * floor), everyone's blows today, whether the stair is open, and how many in this copy struck it just now.
 */
export const MinePassageState = schema(
  {
    here: t.boolean(),
    x: t.float32(),
    y: t.float32(),
    hits: t.uint8(),
    open: t.boolean(),
    hitters: t.uint8(),
  },
  'MinePassage',
)
export type MinePassageState = SchemaType<typeof MinePassageState>

/** A mine floor copy's render state: the players on it (same fields as on a farm) and its rocks. */
export const MineRoomState = schema(
  {
    /** The floor (1 to 30): the client lays the map of its band (shared mineMapFileOfFloor). */
    floor: t.uint8(),
    /** By session id. */
    farmers: t.map(FarmerState),
    /** By rock id. */
    rocks: t.map(MineRockState),
    passage: MinePassageState,
  },
  'MineRoom',
)
export type MineRoomState = SchemaType<typeof MineRoomState>
