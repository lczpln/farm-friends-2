import { schema, t, type SchemaType } from '@colyseus/schema'
import { NPCS, npcLookJson, type NpcId, type NpcStance } from '@ff2/shared'

/** One of the game's people (NpcView in @ff2/shared): drawn like a player, hidden while not out (`outside` false). */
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

/** The fields of an NPC the room shares with its players (NpcView); the schema object or a plain one in tests. */
export interface NpcFields extends NpcStance {
  name: string
  look: string
  outside: boolean
}

/** Who this is: every room names and dresses its NPCs here. */
export function introduceNpc<S extends NpcFields>(state: S, npc: NpcId): S {
  state.name = NPCS[npc].name
  state.look = npcLookJson(npc)
  return state
}
