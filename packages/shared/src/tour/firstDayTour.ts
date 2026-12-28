import { FARM_COMMAND, type FarmCommand } from '../commands/farmCommand'
import { isTileWet } from '../farming/growth'
import type { FarmContext } from '../farming/plots'
import { tileKey, type PlayerDoc } from '../player/PlayerDoc'

/**
 * Tio Cedinho's first-day tour (#137): right after the farm is created he shows the loop once, a step at a time,
 * each shown until the player does it. The server moves the step on when the matching command is applied (the same
 * rule runs in the client's prediction), so a player who closes the game resumes at the same step.
 *
 * The garden starts tilled (the farm map's soil), so the tour starts at sowing (Lucas, 2026-12-17).
 *
 * `crescer` is the wait between the first watering and the first harvest: nothing is shown while the crop grows.
 */
export const TOUR_STEPS = ['plantar', 'regar', 'crescer', 'vender', 'fim'] as const
export type TourStep = (typeof TOUR_STEPS)[number]

export const TOUR_STEP = {
  plant: 'plantar',
  water: 'regar',
  grow: 'crescer',
  ship: 'vender',
  done: 'fim',
} as const satisfies Record<string, TourStep>

/** Where a new farmer starts. Every farmer who played before the tour existed is put at the end (never shown). */
export const TOUR_FIRST_STEP: TourStep = TOUR_STEP.plant

/**
 * The command that finishes each step. Watering finishes only its own step, and only on a planted cell (watering bare
 * soil is not the lesson); planting, harvesting and shipping prove the steps before them, so a player who runs
 * ahead jumps the tour past what is already done.
 */
const STEP_DONE_BY: Partial<Record<FarmCommand['type'], { step: TourStep; jumps: boolean }>> = {
  [FARM_COMMAND.plant]: { step: TOUR_STEP.plant, jumps: true },
  [FARM_COMMAND.water]: { step: TOUR_STEP.water, jumps: false },
  [FARM_COMMAND.harvest]: { step: TOUR_STEP.grow, jumps: true },
  [FARM_COMMAND.ship]: { step: TOUR_STEP.ship, jumps: true },
}

function stepIndex(step: TourStep): number {
  return TOUR_STEPS.indexOf(step)
}

/** Whether the tour is over (finished or skipped). */
export function isTourDone(doc: PlayerDoc): boolean {
  return doc.tour.step === TOUR_STEP.done
}

/**
 * Moves the tour on after a command was applied (never after a refused one). A seed sown in soil that is already wet
 * needs no watering: the tour goes straight to the wait for the harvest.
 */
export function advanceTour(ctx: FarmContext, command: FarmCommand): void {
  const doc = ctx.doc
  const rule = STEP_DONE_BY[command.type]
  if (rule === undefined || isTourDone(doc)) return
  const current = stepIndex(doc.tour.step)
  const finished = stepIndex(rule.step)
  if (rule.jumps ? finished < current : finished !== current) return
  if (command.type === FARM_COMMAND.water && !hasCrop(ctx, command.u, command.v)) return
  doc.tour.step = TOUR_STEPS[finished + 1] ?? TOUR_STEP.done
  if (command.type === FARM_COMMAND.plant && isWet(ctx, command.u, command.v)) doc.tour.step = TOUR_STEP.grow
}

function hasCrop(ctx: FarmContext, u: number, v: number): boolean {
  return (ctx.doc.tiles[tileKey(u, v)]?.crop ?? null) !== null
}

function isWet(ctx: FarmContext, u: number, v: number): boolean {
  const tile = ctx.doc.tiles[tileKey(u, v)]
  return !!tile && isTileWet(tile, ctx.now, ctx.growth)
}

/** "Pular": the tour ends and never shows again. */
export function skipTour(doc: PlayerDoc): void {
  doc.tour.step = TOUR_STEP.done
}
