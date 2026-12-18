import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'

/** A trail's render state: its one walker, with the fields a farmer has everywhere (#337). */
export const TrailRoomState = schema(
  {
    /** By session id. */
    farmers: t.map(FarmerState),
  },
  'TrailRoom',
)
export type TrailRoomState = SchemaType<typeof TrailRoomState>
