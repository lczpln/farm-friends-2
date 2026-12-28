import { atDensity, FARM_REFUSAL, FENCE_ITEM, type FarmRefusal, type FenceItemId } from '@ff2/shared'

/** What the scene calls the pieces of the decoration fence: ids of its own, clear of the map's and the placed ones. */
export const FENCE_PIECE_FIRST_ID = 900_000
/** A standing run or gate of the decoration fence: its bubbles store it. */
export const FENCE_TARGET = 'fence'

/** How a line of fence is drawn with the finger (tiles). */
export const FENCE_STROKE = {
  /** The finger goes this far from a corner before the line grows to the next: more than half, so it never flickers. */
  stepAt: 0.62,
  /** The open end of a fence that stands pulls the finger from further than any other corner. */
  pull: 0.95,
  /** The opening between two standing posts draws the gate from this far (tiles). */
  gatePull: 0.6,
  /** Held a little higher over its place until it is let go (px). */
  liftPx: atDensity(3),
  alpha: 0.82,
  /** The number beside the finger stands clear over the runs behind it (screen px). */
  countLiftPx: atDensity(24),
  riseMs: 130,
  sinkMs: 90,
  /** A run that may not stand: added over its own colours, so it reads as red wood and not as a hole. */
  refusedTint: 0x8c1408,
  /** Let go of, it shakes and goes. */
  shake: { px: atDensity(2), ms: 45, swings: 3 },
} as const

/** The corner under the finger: cream on free ground, bigger and lime where the line joins a fence that stands, red where it may not go. */
export const FENCE_CORNER = {
  free: { radius: atDensity(2), rim: atDensity(1), colour: 0xfff0cf },
  joined: { radius: atDensity(3), rim: atDensity(1), colour: 0xc8f04a },
  refused: { radius: atDensity(3), rim: atDensity(1), colour: 0xe0482c },
  contour: 0x30140f,
} as const

/** The wave of runs coming down after the finger lets go. */
export const FENCE_LANDING = {
  everyMs: 55,
  hopMs: 190,
  hopPx: atDensity(8),
  stretch: 1.15,
  squash: 0.86,
  squashMs: 40,
  settleMs: 60,
  /** What stood already gives way a little as a new run locks onto its post. */
  nudge: 0.88,
  nudgeMs: 60,
  shake: { px: 1, ms: 60 },
} as const

/** The gate opens for whoever comes near and closes behind them; closing further off, so it never flaps (tiles). */
export const FENCE_GATE = { openTiles: 1.1, closeTiles: 1.3, halfMs: 90, loudness: 0.4 } as const

export const FENCE_TEXT = {
  spent: { [FENCE_ITEM.run]: 'Acabou a cerca', [FENCE_ITEM.gate]: 'Acabou o portão' } satisfies Record<
    FenceItemId,
    string
  >,
  overRun: 'Já tem cerca aqui',
  refusal: {
    [FARM_REFUSAL.spotTaken]: 'Lugar ocupado',
    [FARM_REFUSAL.nearGate]: 'Muito perto da porteira',
    [FARM_REFUSAL.cutsPath]: 'Fecha o caminho',
    [FARM_REFUSAL.blocksFront]: 'Deixe livre a frente do correio',
    [FARM_REFUSAL.closesTheWay]: 'Deixe uma passagem',
    [FARM_REFUSAL.fenceFull]: 'A fazenda já tem cerca demais',
  } as Partial<Record<FarmRefusal, string>>,
} as const
