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
  /** The night's drawings, and its lights with them, come only with the rain. */
  readonly nightNeedsRain?: true
  /** It stands on the gate's outer post, so the right side has drawings of its own (`direita...`). */
  readonly onPost?: true
}

/** One whole swing: `drawings` steps, named `<name>-0`, `<name>-1`... The first one by day is the piece as it is. */
const swing = (name: string, drawings: number, ms: number): readonly Beat[] =>
  Array.from({ length: drawings }, (_, step) => ({
    drawing: name === BY_DAY && step === 0 ? '' : `${name}-${step}`,
    ms,
  }))
const beats = (list: readonly (readonly [drawing: string, ms: number])[]): readonly Beat[] =>
  list.map(([drawing, ms]) => ({ drawing, ms }))
const birdAt = (...steps: readonly (readonly [step: number, ms: number])[]) =>
  steps.map(([step, ms]) => [`passaro-${step}`, ms] as const)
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
  'porteira-sino': { day: swing(BY_DAY, 8, 140) },
  // Its eyes light up on a rainy night, and blink.
  'porteira-carranca': {
    day: [{ drawing: '', ms: 1000 }],
    night: beats([
      ['noite-0', 2600],
      ['', 140],
      ['noite-0', 900],
      ['', 140],
    ]),
    nightNeedsRain: true,
    onPost: true,
  },
  'porteira-lampiao': {
    day: [{ drawing: '', ms: 1000 }],
    night: [{ drawing: 'noite-0', ms: 1000 }],
    onPost: true,
  },
  // Two swings and a glint.
  'porteira-ferradura': {
    day: [
      ...swing(BY_DAY, 8, 170),
      ...swing(BY_DAY, 8, 170),
      ...beats([
        ['brilho-1', 90],
        ['brilho-2', 130],
        ['brilho-3', 90],
      ]),
    ],
  },
  // The bird comes with a bit of mud, looks round, works at the nest and flies off; at night nobody is seen.
  'porteira-ninho': {
    day: beats([
      ['', 900],
      ...birdAt([1, 900], [2, 110], [3, 110], [4, 110], [5, 110], [6, 110], [7, 700], [8, 260], [7, 160], [8, 260]),
      ...birdAt([7, 160], [8, 420], [7, 800], [9, 110], [10, 110], [11, 110], [12, 110], [13, 110], [14, 500]),
    ]),
    night: [{ drawing: '', ms: 1000 }],
  },
}

/** The atlas frame of a gate decoration's drawing, on the side of the gate it is tied to. */
export function gateFrame(id: string, drawing: string, onRight = false): string {
  const isMirrored = onRight && GATE_LOOKS[id as DecorationId]?.onPost
  const name = [isMirrored && RIGHT_SIDE, drawing].filter(Boolean).join('-')
  return name ? `${id}_${name}` : id
}
const RIGHT_SIDE = 'direita'
/** From the left outer post to the right one: the farm's gate is this wide (art px). */
export const GATE_POSTS_APART = { x: 36.8, y: 18.4 }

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
