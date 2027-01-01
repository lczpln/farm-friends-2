import { atDensity } from '@ff2/shared'

/**
 * The garden gate's sign and the fence that grows when it is paid (#139, the "Horta maior" mockup), and the farmer's
 * hop when the fence moves over them (#314). Times are ms from the tap that pays.
 */
export const GARDEN_GATE = {
  /** The icon of the garden's growing (the action bubble, the toasts, the level-up's tag). */
  icon: 'cerca',
  /**
   * While a step can be paid (and afforded) and the sign was not tapped yet, it nods now and then with a coin glint at
   * the top of its board, so it reads as something to tap (critic); after the first tap or a payment it stops for good.
   */
  beckon: { scaleX: 1.06, scaleY: 0.9, ms: 90, everyMs: 8000 },
  glint: { colour: 0xfff2b0, size: atDensity(2), smallSize: atDensity(1), frameMs: 80, below: atDensity(3) },
  /** 520 to 1400 ms: coins arc from the balance to the sign, one every 90 ms; the sign squashes on each. */
  coinsAtMs: 520,
  coins: 5,
  coinEveryMs: 90,
  signSquash: { scaleY: 0.9, ms: 60 },
  /** 1400 ms: the sign hops, the gate creaks. */
  signHopAtMs: 1400,
  signHop: { height: atDensity(4), ms: 200 },
  /** The boards start; the last one landing closes the corner, lights the new strip and brings the title. */
  boardsAtMs: 1420,
  /** Once the coins are in, the view glides to the side that grows, so its boards are seen jumping. */
  lookAtMs: 1000,
  lookMs: 420,
  /** On a new row the sign leads the wave by two boards, out of the first run's way. */
  signLeadMs: 110,
  boardEveryMs: 55,
  board: {
    crouchScaleY: 0.8,
    crouchMs: 60,
    stretchScaleY: 1.15,
    flyMs: 300,
    lift: atDensity(13),
    landScaleY: 0.9,
    landMs: 80,
    /** One art pixel of camera shake as each board lands. */
    shakeMs: 60,
    shakeIntensity: 0.002,
  },
  /** The new corner runs grow while the last board falls and close as it lands, with a tick a little lower. */
  growMs: 180,
  growTickSemitones: -5,
  /** The new strip of grass lights up at once and fades away, and sparkles pop over it. */
  flashMs: 420,
  flashAlpha: 0.5,
  flashColour: 0xffffff,
  sparkles: 6,
  sparkleIcon: 'estrela-selo',
  sparkleRise: atDensity(10),
  sparkleMs: 500,
  /** With the flash, "Horta maior!" and the plots count, centred on the screen at this share of its height. */
  titleHoldMs: 1300,
  titleScale: 2,
  titleGap: atDensity(1),
  titleAtHeight: 0.25,
  /** A new Nível opened the next step (#140): the sign nods with the bubbles' sound, a little higher. */
  opened: { semitones: 3 },
  /** A tap once the fence closed ends the show in this long; before that it does nothing, so the jump is always seen. */
  hurryMs: 150,
  /** Too few réis: the action bubble shakes (as any greyed bubble), the réis pill blinks red. */
  pillBlinks: 2,
  /** How long what keeps the garden from growing stays lit up. */
  inTheWayMs: 2600,
  /** Tilling outside the fence: the mark goes reddish for a moment. */
  outsideMarkTint: 0xc0503a,
} as const

/** The farmer hops out with the fence (#314): the board's crouch, arc and bounce. */
export const FENCE_HOP = {
  crouchScaleY: GARDEN_GATE.board.crouchScaleY,
  crouchMs: GARDEN_GATE.board.crouchMs,
  flyMs: GARDEN_GATE.board.flyMs,
  lift: GARDEN_GATE.board.lift,
  landScaleY: GARDEN_GATE.board.landScaleY,
  landMs: GARDEN_GATE.board.landMs,
} as const

/** What the gate's sign says (pt-BR). */
export const GARDEN_GATE_TEXT = {
  level: (level: number) => `Nível ${level}`,
  locked: (level: number) => `A horta cresce no nível ${level}`,
  missing: (reis: string) => `Faltam ${reis} réis`,
  blocked: 'Mova a horta antes de ampliar',
  /** Said with the view on what it is about. */
  inTheWay: 'Tire isso do caminho pra horta crescer',
  bigger: 'Horta maior!',
  plots: (plots: number) => `${plots} canteiros`,
  full: 'A horta já está no tamanho máximo',
} as const
