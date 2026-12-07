import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'

/** A village copy's render state: the players walking in it (same fields as on a farm; `owner` is always false). */
export const VillageRoomState = schema(
  {
    /** By session id. */
    farmers: t.map(FarmerState),
  },
  'VillageRoom',
)
export type VillageRoomState = SchemaType<typeof VillageRoomState>
