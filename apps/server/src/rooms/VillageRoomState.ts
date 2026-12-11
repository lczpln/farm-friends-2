import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'

/** One of the village's people (NpcView in @ff2/shared): drawn like a player, hidden while inside. */
export const NpcState = schema(
  {
    name: t.string(),
    look: t.string(),
    x: t.float32(),
    y: t.float32(),
    facing: t.string(),
    moving: t.boolean(),
    outside: t.boolean(),
  },
  'Npc',
)
export type NpcState = SchemaType<typeof NpcState>

/** A village copy's render state: the players walking in it (same fields as on a farm; `owner` is always false). */
export const VillageRoomState = schema(
  {
    /** By session id. */
    farmers: t.map(FarmerState),
    /** By VillageNpcId. */
    npcs: t.map(NpcState),
  },
  'VillageRoom',
)
export type VillageRoomState = SchemaType<typeof VillageRoomState>
