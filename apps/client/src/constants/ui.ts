import { ORCHARD } from '@ff2/shared'
import { BUBBLE_PAPER_COLOURS } from './interaction'
import { atDensity, BAR_ITEM_ID, FENCE_ITEM, HORSES } from '@ff2/shared'
import { BAG_SHEET_ART, NOTICE_ART } from './entryArt'
/**
 * Where notices hang (the toast): under the HUD's lowest piece, the sun/moon clock at the top right
 * (margin 4 + coin pill 15 + gap 2 + clock 20 at density 1), so a wide notice never covers it (Lucas, 2026-12-11), and one line
 * of it ends clear of a shop sheet's heading.
 */
export const NOTICE_TOP = atDensity(43)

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

export const SPEECH_PORTRAIT_RADIUS = atDensity(15)

/** The blinking mark that says a tap goes on (speech boxes) or folds a letter away (#289). */
export const CONTINUE_MARK = '↓'

/** A line on paper with an icon (notices, tabs, the energy cost tag, banners): its height, icon and spacing. */
export const PAPER_LABEL = {
  height: atDensity(20),
  /** Space between an icon and its text. */
  iconGap: atDensity(2),
  iconSize: atDensity(16),
} as const

/**
 * The bag (Bolsa, critique 04): a wood disc at the bottom right (the Nível medal's piece) opens a sheet that rises out
 * of its corner: a wood frame, paper inside, folder tabs on top and a grid of item cells. Sizes in art px.
 */
export const BAG = {
  margin: atDensity(6),
  columns: BAG_SHEET_ART.columns,
  cell: atDensity(BAG_SHEET_ART.cell),
  /** The count's corner from the cell's corner: 3 px clear of the slot's edge (critique 04 r4). */
  countInset: atDensity(2.5),
  /** A forge tier's Nível medal sits this far in from the slot's top left (#170). */
  levelInset: atDensity(1.5),
  /**
   * Quality stars (atelier icon 'estrela-selo') in a small row along the cell's top edge, the same slots for every
   * item (critique 01, round 2): the first star's middle from the cell's top left, and the step between stars. The
   * item's icon sits a little lower so the row does not hide it.
   */
  starX: atDensity(5),
  starY: atDensity(3.5),
  starStep: atDensity(5),
  maxStars: 3,
  /** The selected slot: a lit rim and a small swell (its name is in the footer). */
  selection: { colour: 0xf2c84b, width: atDensity(1), scale: 1.06 },
  /**
   * A sold-out slot (the seed crate, #135, critic r1): slot and icon at this alpha and the icon without colour
   * (ColorMatrix saturate), so it reads "sold out", not an empty slot; its "0" stays at full strength.
   */
  dimmedAlpha: 0.6,
  dimmedSaturate: -1,
} as const

/** Each folder tab's icon (critique 04): the bag, the seed shop, what can be sold, what is in the box. */
export const BAG_TAB_ICON = {
  bag: 'bolsa',
  seeds: 'semente',
  toShip: 'moeda',
  inBox: 'caixote',
  /** Tia Lurdinha's seed crate at the gate (#135, art #136). */
  seedCrate: 'caixote-sementes',
} as const

/** The Bolsa button: a hop when something lands in it, a squash when pressed, a green pip while something is new. */
export const BAG_BUTTON = {
  hop: atDensity(3),
  hopMs: 90,
  squash: { scaleX: 1.12, scaleY: 0.88, ms: 90 },
  /** Something landing in it: it stretches up and narrows, then springs back with a little overshoot. */
  receive: { scaleX: 0.92, scaleY: 1.12, inMs: 70, backMs: 160 },
  /** A thing flying in aims this far above the button's middle: the bag's mouth. */
  mouthAbove: atDensity(5),
  pip: {
    key: 'bag-pip',
    /** Diameter, and the pip's centre from the button's centre (on the rim, upper right). */
    size: atDensity(5),
    offsetX: atDensity(8),
    offsetY: -atDensity(8),
    colours: { fill: 0x6cc24a, light: 0xb4ec7c, rim: 0x2f5a1a },
    /** It bounces once when it appears. */
    bounce: { scale: 1.5, ms: 160 },
  },
} as const

/** A full Bolsa refused something (#410): the paper over what was touched says so, then goes. */
export const BAG_FULL_NOTE = {
  text: 'Bolsa cheia',
  icon: BAG_TAB_ICON.bag,
  holdMs: 1400,
} as const

/** The bag sheet's layout, look and motion (critique 04, Bolsa). */
export const BAG_SHEET = {
  /** A tab's icon hops as something lands in it: this share of its height. */
  tabHop: { share: 0.22, ms: 60 },
  border: atDensity(BAG_SHEET_ART.border),
  padding: atDensity(BAG_SHEET_ART.padding),
  footer: atDensity(BAG_SHEET_ART.footer),
  /** Space between the sheet's foot and the top of the Bolsa button. */
  aboveButton: atDensity(4),
  /** Space kept above the sheet's tabs (under the HUD's top row). */
  topClearance: atDensity(40),
  tab: {
    /** Rows of the tab picture's rounded foot (and its line), left off the open tab so it runs into the paper. */
    footRows: 5,
    /** Corner width the tab keeps whole when stretched sideways. */
    corner: atDensity(6),
    padX: atDensity(5),
    iconGap: atDensity(2),
    /** The first tab's left from the frame's left, and the space between tabs. */
    firstX: atDensity(6),
    gap: atDensity(1),
    /** Closed tabs sit lower and a tone darker, behind the frame (critique 04 r4: 4 to 6 px). */
    closedDrop: atDensity(2.5),
    closedTint: 0xd8c8a8,
    /** The check of a tab with something ready, over its icon's lower left (from the icon's left and middle). */
    seal: { x: 7, y: 8 },
  },
  /** The footer strip: its text from the paper's left and right, and a hairline above it. */
  footerInset: atDensity(2),
  tightSpacing: -1,
  footerLine: { colour: 0xc9b088, width: atDensity(0.5) },
  /**
   * The footer's two lines (#350), baselines from the strip's top: the name alone, then the receipt on the left (small,
   * quiet) and the amount with its coin on the right.
   */
  footerNameBaseline: atDensity(10),
  footerDealBaseline: atDensity(21),
  /** Between a receipt's parts ("120", "X", "1 725"). */
  receiptGap: atDensity(3),
  /** A touch lighter than the name above it; size makes the hierarchy, not a faded ink (critic r1). */
  receiptAlpha: 0.85,
  /** An empty view: its icon faded and large in the middle of the paper, one line under it. */
  empty: { iconScale: 2, iconAlpha: 0.35, gap: atDensity(4) },
  /** The cells pop in one after another while the sheet rises. */
  motion: {
    cascadeMs: 20,
    cellPopMs: 140,
    cellPopFrom: 0.6,
  },
} as const

/**
 * A wood sheet over the dimmed world (ui/kit/WoodSheet: the bag's and the menu's): it springs in from its button, this
 * far away and half faded, and drops back towards it when it closes.
 */
export const WOOD_SHEET = {
  dim: { colour: 0x000000, alpha: 0.3 },
  motion: {
    springFrom: atDensity(24),
    openMs: 180,
    closeMs: 120,
    dropTo: atDensity(14),
    /** One sheet taking another's place (the menu and the friends sheet) slides sideways this far. */
    slide: atDensity(40),
    slideMs: 200,
  },
} as const

/** Draw order of the bag over the HUD (added to UI_DEPTH): the dim world, then the sheet, then the button over it. */
export const BAG_LAYER = {
  dim: 20,
  closedTab: 21,
  frame: 22,
  paper: 23,
  /** Over the paper: its foot hides the paper's top line. */
  openTab: 24,
  slot: 26,
  selection: 27,
  icon: 28,
  badge: 29,
  close: 30,
  closeIcon: 31,
  buttonShadow: 32,
  button: 33,
  buttonIcon: 34,
  pip: 35,
  /** Icons flying into the bag are drawn over its button, so they go in through its mouth (critic, PR 89 r3). */
  flyingIcon: 36,
} as const
/** The middle of what a view draws instead of a grid, on the shops' paper: between the heading and the receipt. */
export const SHEET_STAGE = { x: 146, y: 149 } as const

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
  /** An icon that stands for money rises by this share of itself, off its longer count. */
  cellIconLift: 5 / 32,
} as const
/** The icon of one quality star. */
export const QUALITY_STAR_ICON = 'estrela-selo'

/** The energy cost over the finger while painting: offset up and left so the finger does not hide it. */
export const ENERGY_TAG = {
  offsetX: atDensity(-26),
  offsetY: atDensity(-22),
  /** Stays whole on the screen, this far from its edges. */
  screenMargin: atDensity(4),
} as const

/** Energy under this shows the bar's warning sound once (sound map: energia_baixa). */
export const LOW_ENERGY = 15

export const HUD_TEXT = {
  bag: 'Bolsa',
  emptyBag: 'Bolsa vazia',
  /** The provisional seed tab of the bag, until the village shop (Lucas, 2026-12-06). */
  seeds: 'Sementes',
  /** The shipping box's tabs: what can be sold, and what is in the box (with what it pays at midnight). */
  sell: 'Vender',
  shippingEmpty: 'Nada para vender',
  emptyBox: 'Caixote vazio',
  inBox: 'No caixote',
} as const

/**
 * The words of a bag sheet's receipt (#350), in the capitals of the `nome` font: the left of the footer's second line,
 * under the item's name, says how the amount on its right is made, and is never empty.
 */
export const FOOTER_TEXT = {
  /** One unit: "1 UN". */
  unit: 'UN',
  /** A stack or a pack: "120 X 1 725". */
  times: 'X',
  /** Locked by Nível: "NÍVEL 18". */
  level: 'NÍVEL',
  notForSale: 'NÃO SE VENDE',
  soldOut: 'ESGOTADO',
  owned: 'JÁ É SUA',
  /** One thing turned into another: "6 DÃO 3 BARRAS" (#173). */
  makes: 'DÃO',
} as const

/** The footer's amount (#350): it rolls in place to a newly selected item's (ms). */
export const FOOTER_FEEL = {
  rollMs: 220,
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
  toastTop: NOTICE_TOP,
  toastPadding: atDensity(5),
  toastHeight: atDensity(18),
  /** Between the face at a cooldown notice's left and its words (the face fills its whole icon). */
  toastFaceGap: atDensity(4),
  /** Between that notice's clock and its words, and between the reason and the clock, which stands taller than them. */
  toastClockGap: atDensity(3),
  toastWaitAbove: atDensity(1),
  /** The toast paper is cut from its strip keeping this much of the right and bottom edges (past its round corner). */
  toastCorner: atDensity(8),
} as const

/** What pays for something flies faster than what is won: nobody waits for a payment (Lucas 2026-12-25). */
export const MONEY_FLIGHT = { ms: 270, arc: FEEL.flyArc, endScale: 1, everyMs: 40 } as const

/** The coin icon (réis). */
export const COIN_ICON = 'moeda'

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
/** Dark text on the parchment (its outline tone): titles drawn in a face filled with it. */
export const PAPER_INK = BUBBLE_PAPER_COLOURS.outline
/** Ink for what went well and for what was lost or is missing, on the same paper. */
export const PAPER_GOOD_INK = 0x3f6b2a
export const PAPER_BAD_INK = 0xb3412f

export const TAKE_OVER = {
  border: atDensity(NOTICE_ART.border),
  padding: atDensity(NOTICE_ART.padding),
  /** The title is the paper's ink, like the menu card's name. */
  ink: PAPER_INK,
  hintAlpha: 0.7,
} as const
/** Draw order of the other-tab sheet (added to UI_DEPTH): over everything, the Nível menu included. */
/**
 * The toast over the open sheets (bag, menu): a notice that answers a tap in a sheet must read at full strength, never
 * under the sheet's dim (critic, #135 r2); under the taken-over panel and the level-up show.
 */
export const TOAST_LAYER = { paper: 54, content: 55 } as const
export const TAKE_OVER_LAYER = { dim: 60, frame: 61, paper: 62, content: 63, close: 64, closeIcon: 65 } as const

/** Dots on the held reconnection notice. */
export const CONNECTION_FEEL = { dotEveryMs: 400, maxDots: 3 } as const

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
  /** The room "+35 XP" takes round its middle, and the gap an answer keeps over what hangs there for a finger. */
  label: { halfWidth: atDensity(18), halfHeight: atDensity(5), gap: atDensity(1) },
} as const

/**
 * Small numbers that rise from where something happened and fade ("-2" energy beside its icon, "+12 XP"): how far
 * they rise, how long, and when they start fading (a share of the rise).
 */
export const FLOAT_LABEL = {
  /** Over the HUD and the notices: a "+XP" flying to the medal crosses the toast instead of hiding behind it (#404 critic). */
  layer: TOAST_LAYER.content + 1,
  rise: atDensity(5),
  riseMs: 650,
  /** Full colour until the last moment, then cut fast (a slow fade reads muddy over the soil; critic r2). */
  cutMs: 150,
  /** Space between a label's icon and its text. */
  iconGap: atDensity(1),
  /** A rising label keeps at least this far inside the screen's sides. */
  edge: atDensity(4),
  /** Space between a label's text and its bigger tag ("x2"). */
  tagGap: atDensity(3),
} as const

/** A label on its way into the HUD (ui/kit/LabelFlight). */
export const LABEL_FLIGHT = {
  /** Its tag pops in from this big and knocks the text aside for a moment, as a harvest's stars pop. */
  popScale: 1.3,
  popMs: 120,
  recoil: atDensity(1),
  /** A newer label on the same spot pushes it up to a row of its own... */
  row: atDensity(11),
  pushMs: 120,
  /** ...and it leaves once it could be read for this long. */
  leastHoldMs: 190,
} as const

/**
 * The XP a harvest gave: "+12 XP" rises over the stars, then flies into the Nível of the top bar. While the bonus lasts
 * (#206) it says the plant's own XP first, then a butterfly or firefly touches it and a bigger lime "x2" pops in: the
 * cause is seen, and one label still says it all. The last of the bonus may not cover a whole harvest: "+37" then.
 */
export const XP_LABEL = {
  text: (xp: number) => `+${xp} XP`,
  /** Above the stars' row. */
  above: atDensity(12),
  holdMs: 420,
  flyMs: 480,
  bonus: {
    double: 'x2',
    part: (xp: number) => `+${xp}`,
    /** The HUD face's cream (@janela) multiplied into the ring's lime, a step more saturated (XP_RING_COLOURS.rested). */
    tint: 0xb4ff40,
    /** It pops in as the last star lands, never sooner than this; in a row of harvests it comes this soon. */
    leastMs: 240,
    inRowMs: 200,
    /** Then it rests this long before it flies. */
    holdMs: 600,
    /** Its sound: the confirming knock, this many semitones up. */
    semitones: 9,
  },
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

/**
 * The watering can's moments (Lucas 2026-12-10: it ran dry and filled up without a sign): its water while it is in
 * hand, a notice when it runs dry, and the well's answer when it is filled.
 */
export const CAN_FEEL = {
  icon: 'regador',
  empty: 'Regador vazio',
  /** A cell marked with an empty can: where to fill it. */
  emptyHint: 'Regador vazio:\nencha no poço',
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
   * The pin's paper disc: the bubbles' paper, sized so the head at 1x (whole pixels, critic r2) fills most of it, with a
   * heavier outline so it keeps its edge on light grass and paths (critic, r1). A tap counts a little beyond it.
   */
  discKey: 'farmer-pin-disc',
  radius: atDensity(11),
  hitRadius: atDensity(14),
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
  reach: atDensity(18),
  /** Half the farmer's width on the screen: the pin shows once no pixel of them does. */
  bodyHalfWidth: atDensity(8),
  /** The farmer's head (hat and face only), cut round from their own look (idle, facing the player, so the face reads). */
  portraitKey: 'farmer-pin-portrait',
  portraitFrame: 'idle-down 0',
  /** The cut's radius, inside the disc's outline and rim, and its middle below the top of the head. */
  portraitRadius: atDensity(9),
  portraitFocusBelowHead: atDensity(5),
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

/**
 * Pins on the same stretch of edge stand side by side (the farmer's, the way home and the village's, Lucas 2026-12-25):
 * their middles stay this far apart, so neither the discs nor their tap circles meet.
 */
export const PINS_BESIDE = {
  clearPx: FARMER_PIN.hitRadius * 2,
  /** A pin changes sides once its own place is this far past the other's. */
  turnPx: atDensity(4),
  /** Its glide to the place it wants, slower as it arrives (rolling round to the other side takes about 260 ms). */
  glide: { maxPxPerMs: 0.9, minPxPerMs: 0.25, easeMs: 70 },
  /** Making room as the other pin springs up, and taking its own place back once it is gone. */
  roomMs: 180,
} as const

/**
 * The loading screen of a map (farm, village): the title's straw bar and hen, where the title has them, over the map
 * being loaded (Lucas, 2026-12-10: a trip shows where it goes), dimmed; before the map is built, the hour's colour, dark. The bar fills by the steps of
 * joining the map's room, then by the loader's progress on what the map still needs (the farmer's look, its sounds).
 */
export const MAP_LOADING = {
  /** Over everything a map scene draws, HUD and notices included. */
  depth: UI_DEPTH + 1_000,
  /** Black over the map, so the bar and the hen stand out. */
  dimAlpha: 0.58,
  /**
   * Before the map is built, the curtain stands in for it under the dim: by day the map's warm mid tone (grass and
   * earth) in the hour's light, so a wait never reads as a grey frozen screen; by night the hour's colour this bright.
   */
  unbuiltDayTone: 0xc0a460,
  unbuiltNightShade: 0.5,
  /** Once built, the map shows through the curtain over this long. */
  revealMs: 250,
  /** The curtain lifts once the bar and the hen have left (TIMING.loaderLeaveMs), over this long. */
  curtainLiftMs: 300,
  /** Share of the bar filled once the room took the seat, once it sent the player's doc, once the map is built. */
  joined: 0.3,
  doc: 0.55,
  built: 0.75,
} as const

/**
 * The paper sign hanging under the loading bar by two cords while the server is out of reach ("Sem conexão",
 * "Conectando..."): narrower than the bar, it swings in (a damped swing, degrees per step) and rises away once the
 * room answers.
 */
export const HANGING_SIGN = {
  /** The sign is this much narrower than the bar. */
  narrowerPx: atDensity(8),
  heightPx: atDensity(30),
  cordWidthPx: atDensity(1),
  cordLengthPx: atDensity(4),
  /** Each cord this far in from the sign's side. */
  cordInsetPx: atDensity(12),
  cordColour: BUBBLE_PAPER_COLOURS.outline,
  swingDegrees: [5, -3.5, 2, -1, 0] as readonly number[],
  swingStepMs: 110,
  leaveRisePx: atDensity(8),
  leaveMs: 200,
} as const

/**
 * Item ids whose icon has another id in the icon sheet (the bars' metals are linked variants of the copper bar, #172).
 * The mine's ores have their own icons (#188, ids = item ids).
 */
export const ICON_OF_ITEM: Readonly<Record<string, string>> = {
  ...Object.fromEntries(ORCHARD.map((t) => [t.sapling, 'muda-arvore'])),
  ...Object.fromEntries(HORSES.map(({ id, icon }) => [id, icon])),
  [FENCE_ITEM.run]: 'cerca',
  [FENCE_ITEM.gate]: 'portao-cerca',
  [BAR_ITEM_ID.silver]: 'barra-cobre-prata',
  [BAR_ITEM_ID.gold]: 'barra-cobre-ouro',
}

/**
 * A Nível as a small wood medal with its gold ring, the number in the count font: a friend's on their head (#195), a
 * forge tier's Nível on its Bolsa slot (#170).
 */
export const LEVEL_PIP = {
  key: 'nivel-pip',
  size: atDensity(11),
  rimWidth: atDensity(1),
  colours: { fill: 0x8a5a30, light: 0xb07a44, rim: 0xd9a63c },
  bounce: { scale: 1.2, ms: 160 },
} as const

/** The red nailed plate of what ends something: "Sair da conta", "Desfazer" (screen px). */
export const RED_BUTTON = {
  rim: { colour: 0x5f2318, radius: 5 },
  face: { colour: 0xa7442b, inset: 2, radius: 4 },
  light: { colour: 0xcf7250, inset: 5, height: 2 },
  nail: { colour: 0x673326, radius: 2, fromSide: 7, fromTop: 7, fromFoot: 8 },
} as const

/**
 * The small paper tag over a tapped thing (ui/kit/TagNote, #644): the trail's gate tag's paper, rim and tail, with room
 * for two lines.
 */
export const TAG_NOTE = {
  layer: 1,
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
  /** The padlock before the line of something out of reach, and its gap to the words. */
  lockIcon: 'cadeado',
  lockSize: atDensity(10),
  lockGap: atDensity(2),
  /** A line's own icon fills its square, as the padlock does not, so it stands further off. */
  lineIconGap: atDensity(3),
  /** The tail's tip stands this far off the thing (screen px). */
  offThing: atDensity(4),
  /** It goes away after this long, or on the next tap. */
  holdMs: 6000,
  /** It fades in over this long. */
  fadeMs: 150,
} as const
