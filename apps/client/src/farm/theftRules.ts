import {
  MAP_ID,
  INTERIOR_MAP,
  THEFT_REFUSAL,
  cropById,
  vec2,
  type PlotView,
  type TheftLoss,
  type TheftNote,
  type Vec2,
} from '@ff2/shared'
import { BUBBLE_RADIUS } from '../constants/interaction'
import { THEFT_BAR, THEFT_MASK, THEFT_STEP_BACK } from '../constants/theft'

type PlotMap = { get(key: string): PlotView | undefined }

/**
 * Whether a visitor may offer 'Pegar' on the plot (u, v) of the farm they visit (#191): an eligible ripe crop, even during level protection or cooldown so tapping explains the refusal. The server checks it all again.
 */
export function canTakeFrom(view: { plots?: PlotMap }, u: number, v: number): boolean {
  const plot = view.plots?.get(`${u},${v}`)
  if (!plot?.spare || !plot.cropId) return false
  const stages = cropById(plot.cropId)?.stages
  return stages !== undefined && plot.stage === stages[stages.length - 1]
}

/** Refusals about the one thing the visitor asked for: what else they were told to take may still be had. */
const ABOUT_ONE_THING: ReadonlySet<string | undefined> = new Set([
  THEFT_REFUSAL.notRipe,
  THEFT_REFUSAL.nothingToSpare,
  THEFT_REFUSAL.noMilk,
  THEFT_REFUSAL.emptyNest,
  THEFT_REFUSAL.busy,
])

/** Whether a refusal holds for everything on the farm: a limit of the day, being caught, a full Bolsa. */
export const holdsForAll = (refusal: string | undefined): boolean => !ABOUT_ONE_THING.has(refusal)

/**
 * Where a thief at `at` steps to break off taking what stands at `loot`: straight back from it, else the nearest way to
 * that with room for a step.
 */
export function stepBackFrom(at: Vec2, loot: Vec2, isClear: (to: Vec2) => boolean): Vec2 | undefined {
  const { tiles, turns } = THEFT_STEP_BACK
  const back = Math.atan2(at.y - loot.y, at.x - loot.x)
  return turns
    .map((turn) => vec2(at.x + Math.cos(back + turn) * tiles, at.y + Math.sin(back + turn) * tiles))
    .find(isClear)
}

/** How high over a thief's feet the mask's middle floats, clear of what reaches `top` over them (px of the screen). */
export const maskHeight = (top = 0): number => Math.max(THEFT_MASK.height, top + BUBBLE_RADIUS + THEFT_BAR.gap)

/**
 * Where the middle of something `half` wide each way stands so it shows whole between `left` and `right`. It slides at
 * most its own half: what it belongs to, once well off the screen, takes it along.
 */
export function slideIntoView(x: number, half: number, left: number, right: number): number {
  const slide = Math.max(0, left + half - x) - Math.max(0, x + half - right)
  return x + Math.max(-half, Math.min(half, slide))
}

/** Skip legacy attempts before deciding whether to open a note or continue to the forge delivery. */
export function theftLosses(lines: readonly TheftNote[]): TheftLoss[] {
  return lines.filter((line): line is TheftLoss => !line.attempt)
}

/** The yard and interiors share a socket but their tile coordinates are unrelated. */
export function sameTheftArea(local: string | null, event: string | undefined) {
  return (
    (local === MAP_ID.farm ||
      local === INTERIOR_MAP.estufa ||
      local === INTERIOR_MAP.coop ||
      local === INTERIOR_MAP.barn) &&
    local === event
  )
}
