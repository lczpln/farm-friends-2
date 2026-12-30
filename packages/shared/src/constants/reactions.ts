import { SECOND_MS } from './time'

/** The stickers a player shows over their own farmer (Lucas 2026-12-30): free, on every map, nothing gained by it. */
export const REACTION = { oi: 'oi', valeu: 'valeu', kkk: 'kkk', eita: 'eita', festa: 'festa' } as const
export type ReactionId = (typeof REACTION)[keyof typeof REACTION]

/** In the order of their arc, with their names as players read them. */
export const REACTIONS: readonly { id: ReactionId; name: string }[] = [
  { id: REACTION.oi, name: 'Oi' },
  { id: REACTION.valeu, name: 'Valeu' },
  { id: REACTION.kkk, name: 'Kkk' },
  { id: REACTION.eita, name: 'Eita' },
  { id: REACTION.festa, name: 'Festa' },
]
export const isReactionId = (id: unknown): id is ReactionId => REACTIONS.some((reaction) => reaction.id === id)

/** One sticker lasts this long, and the next one comes no sooner. */
export const REACTION_MS = 2 * SECOND_MS
/** Two sent on time may reach the server this much closer together. */
export const REACTION_SLACK_MS = 300
