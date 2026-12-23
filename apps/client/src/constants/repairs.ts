import { atDensity } from '@ff2/shared'

/** What a repair piece's tag says (#644, Lucas 2026-12-22 option 2): short, never a cost. */
export const REPAIR_TEXT = {
  repairsAt: (nivel: number) => `Tio Cedinho conserta no nível ${nivel}.`,
  upgradesAt: (nivel: number) => `Tio Cedinho melhora no nível ${nivel}.`,
  repairHere: 'Conserto na carpintaria.',
  upgradeHere: 'Melhoria na carpintaria.',
  working: 'Em obras',
  soon: 'Em breve',
} as const

/** The tag over a tapped repair piece (#644): the trail's gate tag's paper, rim and tail, with room for two lines. */
export const REPAIR_NOTE = {
  padX: atDensity(5),
  padY: atDensity(3),
  /** Between the name and the line under it. */
  lineGap: atDensity(2),
  rimPx: atDensity(1),
  tailHalf: atDensity(3),
  tailHeight: atDensity(4),
  /** Never wider than this (a longer line wraps to a second one), and this far inside the screen's edge. */
  maxWidth: atDensity(170),
  screenMargin: atDensity(4),
  /** The padlock before the line while the Nível is short, and its gap to the words. */
  lockIcon: 'cadeado',
  lockSize: atDensity(10),
  lockGap: atDensity(2),
  /** The tail's tip stands this far over the piece's top (screen px). */
  abovePiece: atDensity(4),
  /** It goes away after this long, or on the next tap. */
  holdMs: 6000,
  /** It fades in over this long. */
  fadeMs: 150,
} as const
