import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'
import { NpcState } from './npcState'

export { NpcState }

/**
 * A village copy's render state: the players walking in it (same fields as on a farm; `owner` is always false), the
 * NPCs and the village's donations.
 */
export const VillageRoomState = schema(
  {
    /** By session id. */
    farmers: t.map(FarmerState),
    /** By VillageNpcId. */
    npcs: t.map(NpcState),
    /** Réis the whole village gave at the chapel's box, all time (#174): every copy shows the same goal bar. */
    donated: t.number(),
  },
  'VillageRoom',
)
export type VillageRoomState = SchemaType<typeof VillageRoomState>
