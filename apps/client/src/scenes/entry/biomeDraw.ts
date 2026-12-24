import { BIOMES, type Biome } from '@ff2/shared'
import { BIOME_DRAW } from '../../constants/entry'

/** One picture going by in the draw: which, when (ms from the start), and its tick's pitch. */
export interface DrawStep {
  readonly biome: Biome
  readonly atMs: number
  readonly semitones: number
}

export interface BiomeDrawPlan {
  /** The picture on the card before the first step. */
  readonly first: Biome
  readonly steps: readonly DrawStep[]
  readonly landsAtMs: number
}

/**
 * The show of a draw the server already made: the pictures go round in one order, slower and slower, and the wheel
 * stops on `drawn`. Counted back from it, so every tick, the last one too, changes the picture.
 */
export function planBiomeDraw(drawn: Biome): BiomeDrawPlan {
  const { spins, firstStepMs, stepGrowth, tickFall } = BIOME_DRAW
  const steps: DrawStep[] = []
  let wait: number = firstStepMs
  let atMs = 0
  for (let step = 0; step < spins; step++) {
    atMs += wait
    wait *= stepGrowth
    steps.push({ biome: biomeBefore(drawn, spins - step), atMs, semitones: (-tickFall * step) / (spins - 1) })
  }
  return { first: biomeBefore(drawn, spins + 1), steps, landsAtMs: atMs + wait }
}

/** The biome `back` places before `biome` on the wheel. */
function biomeBefore(biome: Biome, back: number): Biome {
  const wheel = BIOMES.length
  return BIOMES[(((BIOMES.indexOf(biome) - back) % wheel) + wheel) % wheel]!
}
