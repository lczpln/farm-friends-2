import { atDensity } from '@ff2/shared'
/** Screen UI drawn over the world (art px of the game canvas, fixed to the camera; sizes designed at density 1). */

/** Atelier's label font (dark text for paper), as the pack-less files `pnpm art:export` copies. */
export const LABEL_FONT_KEY = 'fonte_rotulo'
export const LABEL_FONT_INFO_KEY = 'fonte_rotulo_info'
export const LABEL_FONT_URL = 'fontes/rotulo.png'
export const LABEL_FONT_INFO_URL = 'fontes/rotulo.json'

/**
 * The art density atelier's pixel fonts are drawn at: 2, the 5x7 faces at 2 art px per dot, smoothed (atelier's
 * `smooth` key). The game blows a font up by ART_DENSITY / FONT_DRAWN_DENSITY when it registers it (now 1: none).
 */
export const FONT_DRAWN_DENSITY = 2
/** Texture key suffix of a font blown up to the art density. */
export const BLOWN_FONT_SUFFIX = '@densidade'

/** The paper panel texture stretched (nine-slice) for paper UI. */
export const PAPER_PANEL_KEY = 'paper-panel'
export const PAPER_PANEL_SIZE = atDensity(12)
export const PAPER_PANEL_CORNER = atDensity(4)

/** Above the world and the bubbles. */
export const UI_DEPTH = 950_000

/** A line on paper with an icon (notices, tabs, the energy cost tag, banners): its height, icon and spacing. */
export const PAPER_LABEL = {
  height: atDensity(20),
  /** Space between an icon and its text. */
  iconGap: atDensity(2),
  iconSize: atDensity(16),
} as const

/** The bag (Bolsa): a button at the bottom right, a paper grid of item cells. */
export const BAG = {
  buttonSize: atDensity(24),
  margin: atDensity(6),
  columns: 5,
  cell: atDensity(26),
  /** The count sits inside the slot's lower right corner. */
  countInset: atDensity(2),
  /**
   * Quality stars (atelier icon 'estrela-selo') in a small row along the cell's top edge, the same slots for every
   * item (critique 01, round 2): the first star's middle from the cell's top left, and the step between stars. The
   * item's icon sits a little lower so the row does not hide it.
   */
  starX: atDensity(5),
  starY: atDensity(3.5),
  starStep: atDensity(5),
  iconDrop: atDensity(1),
  /** The icon leans a little left, inside the slot, so a two-digit count chip covers less of it (critique 01, round 3). */
  iconLean: atDensity(1),
  maxStars: 3,
} as const
/**
 * Each item of the bag sits in a slot pressed into the paper (critique 01, round 3): a darker paper square inset from
 * the cell, its top and left edges in shadow and its bottom and right edges lit (the light comes from the upper left).
 */
export const BAG_SLOT = {
  key: 'bag-slot',
  inset: atDensity(1),
  edge: atDensity(1),
  colours: { fill: 0xdcc69c, shadow: 0xb39a6e, light: 0xf6ead0 },
  /** The count sits on a small chip of light paper over the icon's corner, this much wider than its digits. */
  chipPad: atDensity(1),
} as const
/** The icon of one quality star. */
export const QUALITY_STAR_ICON = 'estrela-selo'

/** A paper modal (ui/kit/Modal): margin inside the paper, the tab row's height, space between tab titles, and how
 * faded the tabs not shown are. */
export const MODAL = {
  padding: atDensity(6),
  titleHeight: atDensity(12),
  tabGap: atDensity(8),
  inactiveTabAlpha: 0.45,
} as const

/** The energy cost tag over the finger while painting: offset up and left so the finger does not hide it. */
export const ENERGY_TAG = {
  offsetX: atDensity(-26),
  offsetY: atDensity(-22),
  padding: atDensity(3),
  height: atDensity(18),
} as const

/** Energy under this shows the bar's warning sound once (sound map: energia_baixa). */
export const LOW_ENERGY = 15

export const HUD_TEXT = {
  bag: 'Bolsa',
  emptyBag: 'Bolsa vazia',
  /** The provisional seed tab of the bag, until the village shop (Lucas, 2026-12-06). */
  seeds: 'Sementes',
  /** The shipping box: what it pays at midnight. */
  shipping: 'Caixa',
  shippingEmpty: 'Nada a vender',
  inBox: 'Na caixa',
} as const

/** Game feel: short motions that answer every action (art px designed at density 1, and ms). */
export const FEEL = {
  /** A panel opens by rising this far while fading in. */
  popOffset: atDensity(6),
  popMs: 140,
  /** Opening starts half faded, not invisible: Phaser gives no input to a fully transparent object. */
  popStartAlpha: 0.5,
  /** A pressed button shrinks to this and springs back. */
  pressScale: 0.88,
  pressMs: 90,
  /** A HUD value that changed swells to this and settles. */
  pulseScale: 1.25,
  pulseMs: 180,
  /** A shown number counts to its new value over this long. */
  countUpMs: 450,
  /** An icon flying to the HUD or the bag: travel time, arc height, delay between icons of one burst. */
  flyMs: 520,
  flyArc: atDensity(28),
  flyStaggerMs: 70,
  /** Coins in a payout burst, at most. */
  maxCoinsFlying: 6,
  /** A notice stays this long, then fades. */
  toastMs: 2600,
  toastFadeMs: 260,
  /** Under the HUD's medal (constants/hud.ts: margin 4 + ring 28 at density 1). */
  toastTop: atDensity(38),
  toastPadding: atDensity(5),
  toastHeight: atDensity(18),
} as const

/** The coin icon (réis) and the HUD notices' texts. */
export const COIN_ICON = 'moeda'
export const NOTICE_TEXT = {
  /** Danilo's midnight payout: "Danilo passou: +120". */
  payout: (reis: number) => `Danilo passou: +${reis}`,
} as const

/** The dark veil over the world while it cannot be played (connection down, farm taken by another tab). */
export const VEIL = {
  alpha: 0.2,
  /** Under a held modal the world steps back further. */
  modalAlpha: 0.45,
  fadeMs: 200,
  colour: 0x000000,
  /** Just under the HUD and notices, over the world and the bubbles. */
  depth: UI_DEPTH - 1,
} as const

/** The take-over modal: the hint under the title, one step dimmer and set apart (title, explanation, action). */
export const TAKE_OVER = { hintAlpha: 0.7, hintGap: atDensity(2) } as const

/** Connection notices on the toast: dots that count while reconnecting, and how long "Conectado" stays. */
export const CONNECTION_FEEL = { dotEveryMs: 400, maxDots: 3, backMs: 1000 } as const

/** The visitor's line under the HUD saying whose farm this is (below the notices' row). */
export const VISIT_LABEL = { top: atDensity(60) } as const

/**
 * Where the answer to a touch appears (audit 01, 3.3): never under the thumb. The point a feedback starts from is the
 * touched spot lifted this far, pulled this far towards the screen's middle, and kept this far inside its edges.
 */
export const TOUCH_FEEDBACK = {
  lift: atDensity(22),
  inward: atDensity(8),
  margin: atDensity(14),
  /** Never on the farmer's face: an answer near him starts at least this far above his head (critic r2). */
  overHead: atDensity(3),
  /** An answer this close to the farmer sideways counts as near him (a row of stars is wide). */
  nearFarmer: atDensity(24),
} as const

/**
 * Small numbers that rise from where something happened and fade ("-2" energy beside its icon, "+12 XP"): how far
 * they rise, how long, and when they start fading (a share of the rise).
 */
export const FLOAT_LABEL = {
  rise: atDensity(5),
  riseMs: 650,
  /** Full colour until the last moment, then cut fast (a slow fade reads muddy over the soil; critic r2). */
  cutMs: 150,
  /** Space between a label's icon and its text. */
  iconGap: atDensity(1),
} as const

/** The XP a harvest gave: "+12 XP" rises over the stars, then flies into the Nível of the top bar. */
export const XP_LABEL = {
  text: (xp: number) => `+${xp} XP`,
  /** Above the stars' row. */
  above: atDensity(12),
  holdMs: 420,
  flyMs: 480,
} as const

/**
 * The harvest's stars as the server rolled them (audit 01, 3.2): over the plant, one by one, each popping from big to
 * its size with a rising tick; they hold, then rise and fade.
 */
export const STAR_REVEAL = {
  icon: 'estrela',
  step: atDensity(11),
  everyMs: 150,
  popScale: 1.8,
  popMs: 170,
  holdMs: 650,
  /** Then they rise and shrink to this, in full colour, and are cut in the last moment (critic r2: no muddy fade). */
  rise: atDensity(8),
  endScale: 0.8,
  leaveMs: 260,
  cutMs: 60,
} as const

/** The level-up banner: a paper ribbon in the upper third with the new Nível and the seeds it unlocked. */
export const LEVEL_UP = {
  title: (level: number) => `Nível ${level}!`,
  unlocked: 'Novas sementes',
  /** The ribbon's top, from the screen's top: right under the HUD's medal (a banner, not a modal; critic r2). */
  top: atDensity(36),
  /** It slides down into place and back up out of sight. */
  slideMs: 260,
  padding: atDensity(6),
  lineGap: atDensity(3),
  iconGap: atDensity(2),
  holdMs: 2600,
  /** Stars thrown out of the banner as it opens. */
  sparks: 6,
  sparkReach: atDensity(18),
  /** The burst flies this long, the last third fading. */
  sparkMs: 900,
  /** The seed's name under its icon, and the space between two seeds. */
  nameGap: atDensity(1),
  seedGap: atDensity(6),
} as const

/**
 * The watering can's moments (Lucas 2026-12-10: it ran dry and filled up without a sign): its water while it is in
 * hand, a notice when it runs dry, and the well's answer when it is filled.
 */
export const CAN_FEEL = {
  icon: 'regador',
  empty: 'Regador vazio',
  /** A cell marked with an empty can: where to fill it. */
  emptyHint: 'Regador vazio: encha no poço',
  full: 'Regador cheio',
  /** The last drops sound low (semitones under the can's sound). */
  lastDropsSemitones: -7,
  /** Its notices over the farmer stay up this long. */
  labelMs: 1500,
} as const

/**
 * The farmer's pin (Lucas, 2026-12-10, "como os apps de mapa"): when a pan leaves the farmer off the screen, a paper
 * bubble with the farmer's head rides the screen's edge on the way to them, an arrow on its rim pointing at them; a
 * tap glides the view back. It springs in and out like the action bubbles and floats gently while shown.
 */
export const FARMER_PIN = {
  /** Kept this far inside the screen's edges, and clear of the HUD above and the Bolsa below. */
  margin: atDensity(3),
  /** Under the HUD and the panels (the Bolsa's modal covers it). */
  depth: UI_DEPTH - 4,
  /**
   * The pin's paper disc: the bubbles' paper, 1.25x their size (a thumb's target, the sun dial's size) and with a
   * heavier outline so it keeps its edge on light grass and paths (critic, r1).
   */
  discKey: 'farmer-pin-disc',
  radius: atDensity(14),
  line: atDensity(1),
  /**
   * The tail on the disc's rim, pointing at the farmer: drawn over the rim so its outline runs on from the disc's and
   * disc + tail read as one map pin. Provisional, drawn in code in the bubbles' paper tones, until atelier's paper.
   */
  tailKey: 'farmer-pin-tail',
  tailLength: atDensity(7),
  tailHalfWidth: atDensity(4),
  /** The tail's base reaches this far into the disc, over its outline and shaded rim, so no seam shows. */
  tailTuck: atDensity(3),
  /** Even turns the tail takes (a pixel tail at any angle shimmers). */
  tailSteps: 16,
  /** From the pin's middle to the tail's tip: the pin keeps this far (plus margin) inside the free area. */
  reach: atDensity(21),
  /** Half the farmer's width on the screen: the pin shows once no pixel of them does. */
  bodyHalfWidth: atDensity(8),
  /** The farmer's head (hat and face only), cut round from their own look (idle, facing the player, so the face reads). */
  portraitKey: 'farmer-pin-portrait',
  portraitFrame: 'idle-down 0',
  /**
   * The head is drawn this much larger so hat and face fill the disc (critic, r1); the cut's radius (screen px) and its
   * middle below the top of the head (art px of the look).
   */
  portraitScale: 1.5,
  portraitRadius: atDensity(11.5),
  portraitFocusBelowHead: atDensity(4),
  inMs: 260,
  inEase: 'Back.easeOut',
  fromScale: 0.3,
  outMs: 110,
  outScale: 0.3,
  /** While shown it breathes slowly, so the eye catches it at the edge of sight (critic, r1). */
  breathScale: 1.06,
  breathMs: 1500,
  /** It floats up and down this far, once per floatMs. */
  floatPx: atDensity(1),
  floatMs: 1600,
} as const
