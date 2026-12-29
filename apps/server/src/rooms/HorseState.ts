import { schema, t, type SchemaType } from '@colyseus/schema'

/** A horse waiting on the map (#888), as `HorseView` in @ff2/shared says; a room keeps them by their owner's id. */
export const HorseState = schema(
  {
    horse: t.string(),
    owner: t.string(),
    x: t.float32(),
    y: t.float32(),
    facing: t.string(),
    cameAt: t.number(),
    fromStable: t.boolean(),
  },
  'Horse',
)
export type HorseState = SchemaType<typeof HorseState>
