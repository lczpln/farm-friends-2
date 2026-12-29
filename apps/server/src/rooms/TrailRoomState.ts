import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'
import { HorseState } from './HorseState'

/** The trail's render state: everyone walking it, with the fields a farmer has everywhere (#337, #671). */
export const TrailRoomState = schema(
  {
    /** By session id. */
    farmers: t.map(FarmerState),
    /** The horses waiting along it, by their owner's player id (#888). */
    horses: t.map(HorseState),
    /** By farm: what its stall sells, `StallGoods[]` as JSON (#763). A farm not listed has its stall closed. */
    stalls: t.map('string'),
    /** By farm: what its gate wears, `GateDecorations` as JSON. A farm not listed has a bare gate. */
    gateDecorations: t.map('string'),
  },
  'TrailRoom',
)
export type TrailRoomState = SchemaType<typeof TrailRoomState>
