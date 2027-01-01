/**
 * How much the game draws (Lucas, 2027-01-01): four levels, from what the weakest phone draws to all a strong one can.
 * They are looks only and no setting of the player's: the game goes from one to another by how smoothly the device
 * draws (`graphics/GraphicsJudge`).
 */
export const GRAPHICS_LEVELS = ['low', 'medium', 'high', 'ultra'] as const
export type GraphicsLevel = (typeof GRAPHICS_LEVELS)[number]

export interface GraphicsLook {
  /**
   * The most canvas px an art px gets, what weighs the most on a phone. One: the picture is drawn at its own size and
   * the screen enlarges it. More: the most the screen shows under this, always a whole share of its own px (canvasFit).
   */
  mostScale: number
  /** The darker edges of the screen and the clouds' shadows over the ground. */
  hasVignette: boolean
  hasCloudShadows: boolean
  /** Raindrops and their splashes; fireflies, falling leaves and the dust of the low sun: shares of their own numbers. */
  rain: number
  air: number
  /** How often what moves by steps is drawn anew (the painted water, the flames' light): a share of its usual pace. */
  pace: number
}

const HIGH: GraphicsLook = {
  // What a phone of two px per art px and a little more shows whole (iPhone SE and XR), and half of what most others do.
  mostScale: 2.4,
  hasVignette: true,
  hasCloudShadows: true,
  rain: 1,
  air: 1,
  pace: 1,
}

export const GRAPHICS_LOOK: Readonly<Record<GraphicsLevel, GraphicsLook>> = {
  low: {
    mostScale: 1,
    hasVignette: false,
    hasCloudShadows: false,
    rain: 0.4,
    air: 0.5,
    pace: 0.5,
  },
  medium: { ...HIGH, mostScale: 1 },
  high: HIGH,
  // Every px of the screen, up to the sharpest phones and computers (4 and a little).
  ultra: { ...HIGH, mostScale: 4.5, rain: 1.3, air: 2, pace: 2 },
}

/** The most the air ever holds, for what makes its leaves and dust once. */
export const FULLEST_AIR = Math.max(...Object.values(GRAPHICS_LOOK).map(({ air }) => air))

/** Where a device that never played starts: the look everyone had before there were levels. */
export const FIRST_GRAPHICS_LEVEL: GraphicsLevel = 'high'

/** From this many screen px to a canvas px on, each is shown as a hard square; under it some would look twice as wide as others. */
export const CRISP_FROM_SCREEN_PX = 2

/**
 * With the camera away the canvas is a whole share of the screen's px where that is at most this many times what the art
 * needs; else it is what the art needs, and a little soft, as a weak phone would pay for what it does not see.
 */
export const FAR_SHARE_MOST = 1.2

/** How long what a level leaves out takes to go and to come. */
export const GRAPHICS_FADE_MS = 400

const HOUR_MS = 60 * 60_000

/** When the game goes from one level to another. */
export const GRAPHICS_RULES = {
  /** Frames are judged by the stretch: the mean of this long, without its slowest ones (a hitch is not the level's fault). */
  stretchMs: 2000,
  hitchShare: 0.1,
  /** Nothing is judged this long after a map opens or the game was away, nor just after a change. */
  settleMs: 3000,
  changeSettleMs: 1000,
  /** A frame this long is no frame: the page was hidden or the map was loading. */
  awayMs: 500,
  /** Under this for so many stretches the level goes down, whatever the player is at. */
  tooSlowFps: 24,
  tooSlowStretches: 2,
  /** Under this for so many stretches, the next level down is tried. It stays if it is this much smoother. */
  slowFps: 45,
  slowStretches: 4,
  worthIt: 1.15,
  /** From here on for so many stretches there is room to spare: the next level up is tried. It stays if it holds this much. */
  spareFps: 55,
  spareStretches: 5,
  holdsFps: 50,
  /** How many stretches a level is tried for. */
  trialStretches: 2,
  /** A level that did not hold, or did not help, is left alone this long (past the session), twice as long each time up to a week. */
  retryMs: 6 * HOUR_MS,
  retryMostMs: 7 * 24 * HOUR_MS,
} as const

/** Debug builds only: the level held, whatever the device does (`?grafico=low`). */
export const GRAPHICS_QUERY = 'grafico'
export const GRAPHICS_STORAGE_KEY = 'ff2.graphics'
