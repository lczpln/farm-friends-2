import type { DecorationId } from '@ff2/shared'

/** One drawing of a gate decoration (what its atlas frame adds to its name; empty = the bare name) and how long it holds. */
export interface Beat {
  readonly drawing: string
  readonly ms: number
}

/** What a gate decoration plays, over and over: by day, and with the lamps lit where that is another drawing. */
export interface GateLook {
  readonly day: readonly Beat[]
  readonly night?: readonly Beat[]
}

/** One whole swing: `drawings` steps, named `<name>-0`, `<name>-1`... The first one by day is the piece as it is. */
const swing = (name: string, drawings: number, ms: number): readonly Beat[] =>
  Array.from({ length: drawings }, (_, step) => ({
    drawing: name === BY_DAY && step === 0 ? '' : `${name}-${step}`,
    ms,
  }))
const BY_DAY = 'vento'
const BY_NIGHT = 'noite'

/**
 * The gate decorations drawn whole at every step, as a loose cloth or a lit bulb needs its own light on it. Each
 * drawing is a preset of its piece (art/pieces/porteira-*.json).
 */
export const GATE_LOOKS: Readonly<Partial<Record<DecorationId, GateLook>>> = {
  'porteira-carnaval': { day: swing(BY_DAY, 8, 150) },
  'porteira-sao-joao': { day: swing(BY_DAY, 8, 170), night: swing(BY_NIGHT, 8, 170) },
  // The bulbs of the garland and of the wreath take turns.
  'porteira-natal': { day: [{ drawing: '', ms: 1000 }], night: swing(BY_NIGHT, 2, 600) },
  'porteira-folia': { day: swing(BY_DAY, 8, 180) },
  'porteira-ipe': { day: swing(BY_DAY, 14, 190) },
}

/** The atlas frame of a piece's drawing. */
export const drawingFrame = (id: string, drawing: string): string => (drawing ? `${id}_${drawing}` : id)

/** The decoration that throws confetti as somebody comes by. */
export const CONFETTI_PIECE: DecorationId = 'porteira-carnaval'

/** Confetti over one side of the gate; px of the world and seconds. */
export const CONFETTI = {
  count: 40,
  /** Two at once only for two who come by together: a crowd at the gate is no storm. */
  restSeconds: 1.5,
  colours: [0xe8b33a, 0xd84f45, 0x5fb0e0, 0x4f9a72, 0xc23a62, 0xe07f2c],
  /** How near a farmer's feet come to the gate: on the farm they go through it, on the trail the lane passes before it. */
  reach: { farm: 60, trail: 150 },
  /** Where the bits leave from, along the gate's side from its foot, and how high. */
  from: { left: -24, width: 41, slope: 0.5, front: 4, height: 30, higher: 28 },
  /** How far before (or behind, under 0) the gate they land: the farm's ground ends right before it. */
  lands: { farm: { least: -6, most: 9 }, trail: { least: -20, most: 42 } },
  /** Thrown up, they slow down and drift to the ground, swinging. */
  up: { least: 60, more: 60 },
  across: 44,
  gravity: 190,
  /** The fastest a bit of paper falls. */
  drift: 26,
  swing: { px: 16, turn: 7 },
  livesFor: 4.2,
  fadesFor: 0.6,
  /** In front of the gate and whoever stands in it. */
  inFront: 40,
} as const
