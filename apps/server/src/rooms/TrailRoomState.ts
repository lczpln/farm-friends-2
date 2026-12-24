import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'

/** The trail's render state: everyone walking it, with the fields a farmer has everywhere (#337, #671). */
export const TrailRoomState = schema(
  {
    /** By session id. */
    farmers: t.map(FarmerState),
  },
  'TrailRoom',
)
export type TrailRoomState = SchemaType<typeof TrailRoomState>
