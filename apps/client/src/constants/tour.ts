import { atDensity, type TourStep } from '@ff2/shared'

/**
 * Tio Cedinho's first-day tour (#137): what he says at each step (pt-BR, his Minas speech) and how the pointing hand
 * moves. Steps without a line (`crescer`, `fim`) show nothing.
 */
export const TOUR_LINES: Readonly<Partial<Record<TourStep, string>>> = {
  plantar: 'Bora trabalhar! Toca na terra arada, escolhe Plantar e põe um rabanete.',
  regar: 'Planta com sede não cresce, nem gente. Pega o regador e molha!',
  vender: 'Bota a colheita no caixote. O Danilo passa à meia-noite e paga tudo.',
}

/** The button on every step that ends the tour for good. */
export const TOUR_SKIP_LABEL = 'Pular'

/** The hand's icon (art/icons/mao-apontar.json): a hand pointing down, its fingertip at the bottom middle. */
export const TOUR_HAND_ICON = 'mao-apontar'

export const TOUR_FEEL = {
  /** The hand bobs this far up and down, once each way per `handBobMs`. */
  handBob: atDensity(3),
  handBobMs: 600,
  /** The hand fades in over this long when it appears or moves to a new target. */
  handFadeMs: 200,
  /** The fingertip stops this far above what it points at (a cell's middle, a piece's top). */
  handGap: atDensity(2),
  /** The fingertip stops this far below a piece's picture top (the picture's frame has air over the lid). */
  pieceDrop: atDensity(6),
  /** A farmer this close sideways to the pointed cell (world px) would be hidden: the hand steps this far aside. */
  farmerNear: atDensity(14),
  handAside: atDensity(14),
  handAsideMs: 150,
  /** The pointed cell's ring breathes from this alpha to full and back, once per `ringPulseMs`. */
  ringMinAlpha: 0.5,
  ringPulseMs: 1000,
  /** The next step's box opens this long after the action that finished the last one. */
  nextStepMs: 400,
  /** The Pular button sits this far in from the speech box's right edge, hanging below its bottom edge. */
  skipInset: atDensity(8),
  skipOverlap: atDensity(3),
  /** The box's bottom stands this far above the HUD's bottom row (the Bolsa, the tool chip). */
  boxOverHud: atDensity(4),
} as const

/**
 * The view's quick trip to the shipping box and back when its step opens (Lucas 2026-12-24): it leaves once the farmer
 * has been idle for `calmMs`, glides there in `goMs` and stays `stayMs`, long enough to see the hand.
 */
export const TOUR_GLANCE = { calmMs: 500, goMs: 480, stayMs: 1300 } as const

/** Depth of the hand in the world: over the farm and its names, under the action bubbles. */
export const TOUR_HAND_DEPTH_UNDER_BUBBLES = 1
