import { atDensity, REACTION_MS, REACTIONS, type ReactionId } from '@ff2/shared'
import type { BubbleOption } from '../interaction/Interactable'
import { SOUND } from './audio'
import { CHARACTER_KEY_PREFIX } from './character'
import { BUBBLES_OVER_HEAD_PX } from './horses'
import { ACTION } from './interaction'

/** The animated stickers (tools/item-art/reacoes.ts): a tag for each reaction. */
export const REACTION_SHEET = `${CHARACTER_KEY_PREFIX}reacoes`
export const reactionTag = (id: ReactionId): string => `${id}-down`

/** What each sticker is heard by, one's own and others'; it starts with the sticker and keeps its beat. */
export const REACTION_SOUND: Readonly<Record<ReactionId, string>> = {
  oi: SOUND.reactionOi,
  valeu: SOUND.reactionValeu,
  kkk: SOUND.reactionKkk,
  eita: SOUND.reactionEita,
  festa: SOUND.reactionFesta,
}

/** The arc over the player's own farmer. */
export const REACTION_BUBBLES: readonly BubbleOption[] = REACTIONS.map(({ id, name }) => ({
  action: ACTION.sendReaction,
  iconId: `reacao-${id}`,
  reaction: id,
  label: name,
}))
export const REACTION_ARC_OVER_HEAD_PX = BUBBLES_OVER_HEAD_PX

/** A finger is on the farmer this near their middle (world px). */
export const FARMER_TAP_HALF_WIDTH = atDensity(7)

/**
 * A sticker over somebody (world px). It grows and shrinks from its foot, so it never comes down over the hair and the
 * eyes, in a few steps of whole pixels (critic).
 */
export const STICKER = {
  ms: REACTION_MS,
  /** From the top of the head to the foot of the picture. */
  overHead: atDensity(1),
  /** How big it is, step by step, from its first moment and up to its last. */
  enters: { stepMs: 45, scales: [0.4, 0.8, 1.12] },
  leaves: { stepMs: 45, scales: [0.75, 0.35] },
  /** Room that names leave round it, from its foot. */
  halfWidth: atDensity(12),
  height: atDensity(23),
  /** Two that stand this near each other step aside, so neither hides the other. */
  apart: { x: atDensity(17), y: atDensity(18) },
} as const
