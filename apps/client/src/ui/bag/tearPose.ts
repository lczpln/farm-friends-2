import { TEAR_CLOSE, TEAR_FOLDS, TEAR_HOLE, TEAR_LOOK, TEAR_OPEN, type TearStep } from '../../constants/seedTear'

/** How far a seed's paper is torn. It outlives the receipt, which is drawn anew with every quantity. */
export interface TearState {
  /** What the player asked for last: open, or whole again. */
  open: boolean
  /** 0 whole, 1 torn as far as it goes. */
  progress: number
  slant: number
}

export const wholePaper = (): TearState => ({ open: false, progress: 0, slant: 0 })

/** Torn, or whole, at once. */
export function settleTear(state: TearState): void {
  state.progress = state.open ? 1 : 0
  state.slant = state.open ? TEAR_LOOK.restSlant : 0
}

export const tearShows = ({ progress }: TearState): boolean => progress > TEAR_LOOK.shownFrom

/** Where the front of the tear is, at the middle of its height. */
export const tearFront = ({ progress }: TearState): number =>
  Math.round(TEAR_LOOK.from + (TEAR_LOOK.rest - TEAR_LOOK.from) * progress)

/** The front at one row of the hole: its head runs ahead of its foot. */
export const tearFrontAt = (state: TearState, row: number): number =>
  Math.round(tearFront(state) - state.slant * (0.5 - row / TEAR_HOLE.height))

/** Which drawing of the folded strip: wider the more of it came off. */
export function foldOf({ progress }: TearState): number {
  const fold = Math.floor(progress * (TEAR_FOLDS.length + 1))
  return Math.min(Math.max(fold, 0), TEAR_FOLDS.length - 1)
}

/**
 * What is left to do from where the paper is now, so a tap in the middle of the tear turns it back at once and a
 * receipt drawn anew goes on where the last one stopped.
 */
export function tearSteps({ open, progress }: TearState): TearStep[] {
  if (progress === (open ? 1 : 0)) return []
  if (!open) return [{ ...TEAR_CLOSE, ms: Math.round(TEAR_CLOSE.ms * Math.min(progress, 1)) }]
  const next = TEAR_OPEN.findIndex((step) => step.to > progress)
  if (next < 0) return TEAR_OPEN.slice(-1)
  const step = TEAR_OPEN[next]!
  const start = TEAR_OPEN[next - 1]?.to ?? 0
  const share = Math.min(1, (step.to - progress) / (step.to - start))
  const rest = { ...step, ms: Math.round(step.ms * share), flecks: Math.floor(step.flecks * share) }
  return [rest, ...TEAR_OPEN.slice(next + 1)]
}
