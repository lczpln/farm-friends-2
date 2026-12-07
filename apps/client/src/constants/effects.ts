import { atDensity } from '@ff2/shared'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'
import { ACTION, type ActionId } from './interaction'

/**
 * Small effects atelier exports as strips (art/effects/*.json -> efeitos/<id>.png + Aseprite sheet), played once
 * where a farm action lands. `origin` is the point of the frame that goes on the cell's middle (the effect's own
 * ground point: canvas and origin of its file).
 */
export interface EffectArt {
  key: string
  origin: readonly [number, number]
}
const effect = (id: string, canvas: [number, number], ground: [number, number]): EffectArt => ({
  key: `efeito_${id}`,
  origin: [ground[0] / canvas[0], ground[1] / canvas[1]],
})
export const EFFECT = {
  dust: effect('poeira', [64, 40], [32, 30]),
  drops: effect('gotas', [48, 56], [24, 48]),
  seeds: effect('semente', [32, 40], [16, 34]),
  leaves: effect('folhas', [56, 56], [28, 40]),
} as const satisfies Record<string, EffectArt>
/** Effects of one kind playing at once, at most (a small pool each). */
export const EFFECT_POOL = 4

/** What the farmer does for each action, and what it throws up where it lands. */
export const WORK_LOOK: Readonly<Partial<Record<ActionId, { cycle: CharacterCycle; effect: EffectArt }>>> = {
  [ACTION.till]: { cycle: CHARACTER_CYCLE.till, effect: EFFECT.dust },
  [ACTION.water]: { cycle: CHARACTER_CYCLE.water, effect: EFFECT.drops },
  [ACTION.plant]: { cycle: CHARACTER_CYCLE.plant, effect: EFFECT.seeds },
  [ACTION.harvest]: { cycle: CHARACTER_CYCLE.harvest, effect: EFFECT.leaves },
}

/** A pulled crop jumps (critique 01): squashed for a beat, then up and gone as its icons fly to the bag. */
export const HARVEST_POP = {
  squashX: 1.15,
  squashY: 0.85,
  squashMs: 80,
  rise: atDensity(10),
  riseMs: 200,
} as const
