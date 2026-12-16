import { atDensity } from '@ff2/shared'

/**
 * The garden gate's sign and the fence that grows when it is paid (#139, the "Horta maior" mockup), and the farmer's
 * hop when the fence moves over them (#314). Times are ms from the tap that pays.
 */
export const GARDEN_GATE = {
  /**
   * The bubble over the sign: a paper disc with the fence icon, the price or the Nível on a tag under it. The tag's foot
   * stands this far over the sign's foot, so the whole sign (22 art px tall) and a farmer standing at it show under it (critic).
   */
  bubbleLift: atDensity(44),
  labelGap: atDensity(2),
  /** The price or Nível sits on a parchment tag (critic: bare ink was lost over the post and the crops). */
  tagPadX: atDensity(3),
  tagPadY: atDensity(2),
  /** The icon drawn on the disc. */
  icon: 'cerca',
  /** Before the Nível: the disc is faded paper (not tinted brown, which lost the fence on the dirt path, critic). */
  lockedPaperAlpha: 0.6,
  lockedIconAlpha: 0.6,
  /**
   * The bubble shows only when the sign is tapped (Lucas 2026-12-16: not all the time). It springs up like the action
   * bubbles and folds away by itself after a while; a tap on the sign again folds it at once.
   */
  openStayMs: 4000,
  /** Locked, there is nothing to tap on it: the "Nível N" stays a shorter while. */
  lockedStayMs: 2500,
  /** Opened by a level-up's tag or a refused tilling outside the fence, it stays longer, so it is read. */
  shownStayMs: 6000,
  /**
   * While a step can be paid (and afforded) and the sign was not tapped yet, it nods now and then with a coin glint at
   * the top of its board, so it reads as something to tap (critic); after the first tap or a payment it stops for good.
   */
  beckon: { scaleX: 1.06, scaleY: 0.9, ms: 90, everyMs: 8000 },
  glint: { colour: 0xfff2b0, size: atDensity(2), smallSize: atDensity(1), frameMs: 80, below: atDensity(3) },
  /** While open and payable, the bubble sways now and then, to be seen. */
  sway: { degrees: 4, swings: 2, ms: 400 },
  /** 0 to 400 ms: the bubble sways, the press squashes it, it bursts into paper specks. */
  burstAtMs: 400,
  /** 520 to 1400 ms: coins arc from the Bolsa to the sign, one every 90 ms; the sign squashes on each. */
  coinsAtMs: 520,
  coins: 5,
  coinEveryMs: 90,
  signSquash: { scaleY: 0.9, ms: 60 },
  /** 1400 ms: the sign hops, the gate creaks. */
  signHopAtMs: 1400,
  signHop: { height: atDensity(4), ms: 200 },
  /** 1420 to 2200 ms: the moving side's runs jump one cell out, back to front, 130 ms apart. */
  boardsAtMs: 1420,
  boardEveryMs: 130,
  board: {
    crouchScaleY: 0.8,
    crouchMs: 60,
    stretchScaleY: 1.15,
    flyMs: 200,
    lift: atDensity(6),
    landScaleY: 0.9,
    landMs: 80,
    /** One art pixel of camera shake as each board lands. */
    shakeMs: 60,
    shakeIntensity: 0.002,
  },
  /** 2190 ms: the new corner runs grow out of the ground, with a small tick a little lower. */
  growAtMs: 2190,
  growMs: 180,
  growTickSemitones: -5,
  /** 2200 to 2450 ms: the new strip of grass flashes light and sparkles pop over it. */
  flashAtMs: 2200,
  flashMs: 250,
  flashAlpha: 0.5,
  flashColour: 0xffffff,
  sparkles: 6,
  sparkleIcon: 'estrela-selo',
  sparkleRise: atDensity(10),
  sparkleMs: 500,
  /** 2450 ms: "Horta maior!" and the plots count, in the level-up title face; the new cells blink. */
  titleAtMs: 2450,
  titleHoldMs: 1100,
  titleScale: 2,
  titleGap: atDensity(4),
  outlineBlinks: 3,
  outlineBlinkMs: 180,
  /** 3550 ms: the show ends; the next step's bubble stays folded until the sign is tapped. */
  endAtMs: 3550,
  /** A new Nível opened the next step (#140): the bubble pops from small to its price, a little higher note. */
  opened: { fromScale: 0.4, ms: 320, semitones: 3 },
  /** A tap on the sign: the bubble springs up like the action bubbles (BUBBLE_FEEL from 0.3 in 260 ms). */
  unfold: { fromScale: 0.3, ms: 260, semitones: 0 },
  /** A tap during the show hurries it: everything reaches its end in this long. */
  hurryMs: 150,
  /** Too few réis: the bubble shakes, the réis pill blinks red. */
  shake: { px: atDensity(1), swings: 3, ms: 180 },
  pillBlinks: 2,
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
  bigger: 'Horta maior!',
  plots: (plots: number) => `${plots} canteiros`,
  full: 'A horta já está no tamanho máximo',
} as const
