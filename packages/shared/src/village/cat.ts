import type { Vec2 } from '../iso/vector'

export const CAT_ALLERGY_RANGE_TILES = 3
export const CAT_ALLERGY_COOLDOWN_MS = 60_000
export const PATRICIA_BACK_OFF_TILES = 1
export const CAT_STARTLE_RUN_TILES = 2
export const CAT_MEOW_MIN_GAP_MS = 30_000
export const CAT_LINES = ['Atchim! Ai, de novo esse gato... Atchim!', 'Xô, bichano! Atchim! Desculpa, viu?'] as const

/** One cat per village copy. The line is present only while Patricia is speaking. */
export interface VillageCatView extends Vec2 {
  facing: string
  pose: string
  meows: number
  line: string
  sneezing: boolean
}

export function triggersAllergy(cat: Vec2, patricia: Vec2, elapsedMs: number): boolean {
  return (
    elapsedMs >= CAT_ALLERGY_COOLDOWN_MS &&
    Math.hypot(cat.x - patricia.x, cat.y - patricia.y) <= CAT_ALLERGY_RANGE_TILES
  )
}
