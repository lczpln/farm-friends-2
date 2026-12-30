import { schema, t, type SchemaType } from '@colyseus/schema'
import { FarmerState } from './FarmRoomState'
import { HorseState } from './HorseState'
import { NpcState } from './npcState'

export { NpcState }

export const VillageCatState = schema(
  {
    x: t.float32(),
    y: t.float32(),
    facing: t.string(),
    pose: t.string(),
    meows: t.number(),
    line: t.string(),
    sneezing: t.boolean(),
  },
  'VillageCat',
)

/**
 * A village copy's render state: the players walking in it (same fields as on a farm; `owner` is always false), the
 * NPCs and the village's donations.
 */
export const VillageRoomState = schema(
  {
    /** By session id. */
    farmers: t.map(FarmerState),
    /** The horses waiting here, by their owner's player id (#888). */
    horses: t.map(HorseState),
    /** By VillageNpcId. */
    npcs: t.map(NpcState),
    cat: VillageCatState,
    /** Réis the whole village gave at the chapel's box, all time (#174): every copy shows the same goal bar. */
    donated: t.number(),
    /** The fish of Ana's championship (#930), '' while none is on: her trophy bubble shows with it. */
    championshipFish: t.string(),
  },
  'VillageRoom',
)
export type VillageRoomState = SchemaType<typeof VillageRoomState>
