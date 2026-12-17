import { atDensity, type TourStep } from '@ff2/shared'
import { FEEL } from './ui'

/**
 * Tio Cedinho's first-day tour (#137): what he says at each step (pt-BR, his Minas speech) and how the pointing hand
 * moves. Steps without a line (`crescer`, `fim`) show nothing.
 */
export const TOUR_LINES: Readonly<Partial<Record<TourStep, string>>> = {
  plantar: 'Primeiro, planta um rabanete: toca na terra arada da horta e escolhe Plantar.',
  regar: 'Planta com sede não cresce. Pega o regador e molha.',
  vender: 'O Danilo passa à meia-noite e paga o que estiver na caixa. Coloca a colheita no caixote.',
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
  /** The next step's box opens this long after the action that finished the last one. */
  nextStepMs: 400,
  /** The Pular button sits this far in from the speech box's right edge, hanging over its top. */
  skipInset: atDensity(8),
  /** A page of a long line stays as long as a notice once typed, then the next page types out (the last one stays). */
  pageHoldMs: FEEL.toastMs,
  /** The box's bottom stands this far above the HUD's bottom row (the Bolsa, the tool chip). */
  boxOverHud: atDensity(4),
} as const

/** Depth of the hand in the world: over the farm and its names, under the action bubbles. */
export const TOUR_HAND_DEPTH_UNDER_BUBBLES = 1
