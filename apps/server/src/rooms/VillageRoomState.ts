import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'
import { NpcState } from './npcState'

export { NpcState }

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
