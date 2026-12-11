import { schema, t, type SchemaType } from '@colyseus/schema'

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
