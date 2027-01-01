import { atDensity, type MoonPhase, type WeatherInstrument } from '@ff2/shared'
import { MENU_SHEET_ART, WEATHER_SHEET_ART, weatherRowHeight } from './entryArt'
import { formatReis } from '../ui/formatReis'
import type { WeatherKind } from './weather'

/**
 * The farm HUD (critique 04, Lucas 2026-12-10: "muito texto e pouco game"): a Nível medal with a gold XP ring and a
 * segmented energy bar at the top left, the coins' pill and a sun/moon clock at the top right, and a tool chip at the
 * bottom centre while a tool is in hand. Frames are atelier screen scenes (HUD_SCENE), icons atelier icons; the
 * ring and the bar's segments are painted here pixel by pixel in the art's own tones. Sizes are art px designed at
 * density 1 (atDensity), except where a size comes from an atelier picture.
 */

/** Scene event after the map loader leaves and HUD notices can be read. */
export const HUD_ARRIVED = 'hud-arrived'

/** Space between the HUD and the screen's edges. */
export const HUD_MARGIN = atDensity(4)

/** Drawing order inside the HUD, over UI_DEPTH: the bar's slot and fill, its lightning and number, then the medal. */
export const HUD_LAYER = {
  shadow: 0,
  base: 1,
  icon: 2,
  number: 3,
  medalShadow: 4,
  medal: 5,
  medalNumber: 6,
  /** The jar's butterfly or firefly beside the ring (#206). */
  sitter: 7,
} as const

/** A 1 px dark shadow down and right of the HUD's frames, so they keep their edge over the house's browns. */
export const HUD_SHADOW = { colour: 0x30140f, alpha: 0.55, offset: 1 } as const

/**
 * The XP ring around the Nível medal (the medal picture is 44 art px wide): radii from the ring texture's middle, in
 * art px. A pixel belongs to the ring's inner line, its band or its outer line by the distance of its centre.
 */
export const XP_RING = {
  key: 'hud-anel-xp',
  /** The texture is a square this wide; the ring is centred in it. */
  size: 56,
  // The line reaches under the medal so no gap shows where its round edge steps.
  innerLine: 18.5,
  bandFrom: 22.5,
  bandTo: 26.5,
  outerLine: 27.5,
  /** The ring fills to a new share over this long (ms); a level-up fills it, flashes, and starts the new level. */
  fillMs: 420,
  /** A new Nível: the ring flashes bright, stars fly off its rim, the new number pops in from this scale. */
  levelUpFlashMs: 260,
  /** Back from a new Nível's show the ring lands full, as it flew, then runs down to the new level's XP. */
  drainMs: 200,
  levelUpFlash: 0x806030,
  numberPopScale: 1.3,
  numberPopMs: 320,
  sparks: 6,
  sparkReach: atDensity(10),
  sparkMs: 700,
  /** The small seal star (the bag's quality star): a big star would cover the medal. */
  sparkIcon: 'estrela-selo',
  /** XP that no "+XP" flies in with (a correction, XP from other work) shows after this long (ms). */
  catchUpMs: 3000,
} as const

/**
 * Rested XP on the ring (#143): a lime stretch from the gold's end to where the rested pool reaches. It grows as the
 * porch jar's butterflies or fireflies land on it (#206), or all at once over `growMs` with reduced motion.
 */
export const RESTED_RING = {
  growMs: 600,
  /** The dark line between the gold's end and the lime, art px along the ring. */
  dividerPx: 1,
} as const

/**
 * The tones of the ring, as 0xRRGGBB: the coin icon's gold for XP, and an empty groove in dark gold (critique 04 r1: a
 * dark wood groove made the medal read as a barrel lid), dimmer than any lit gold so the fill always reads. Rested XP
 * (#143) is lime, lit like the gold: `rested` is its body.
 */
export const XP_RING_COLOURS = {
  line: 0x1b1100,
  goldLight: 0xfed98f,
  gold: 0xefc04e,
  goldShade: 0xd9a826,
  goldDark: 0xc39108,
  grooveLit: 0x8a6510,
  grooveShade: 0x6b4c0a,
  restedLight: 0xe6f7a0,
  rested: 0xc2e04c,
  // Even the darkest lime stays lighter than the grass (critic r1: it must never read as more grass).
  restedShade: 0xaad23c,
  restedDark: 0x90b830,
} as const

/** The meal clock shares the medal's gold ring, with a smaller face for the dish. */
export const MEAL_RING = {
  key: 'hud-anel-prato',
  size: atDensity(18),
  innerLine: 12.5,
  bandFrom: 13.5,
  bandTo: 16.5,
  outerLine: 17.5,
  iconSize: atDensity(12),
  /** A dish eaten fills it up to its new share over this long. */
  riseMs: 500,
} as const

/** The medal's number in the button face with a 1 px dark shadow under it. */
export const MEDAL_NUMBER = { shadowColour: 0x30140f, shadowOffset: 1 } as const

/** A ring pixel's light: its outward direction against the light from the upper left (-1 shadow, 1 lit). */
export const RING_LIGHT_STEPS = { light: 0.45, mid: -0.15, shade: -0.65 } as const

/**
 * The energy bar: the dark wood slot (atelier `hud-energia`, 124x18 art px) beside the medal, its gold fill cut in
 * segments of ENERGY_PER_SEGMENT, the lightning icon at its start. Insets are art px inside the slot's picture.
 */
export const ENERGY_BAR = {
  /** The slot starts under the medal's right edge. */
  overlap: atDensity(4),
  /** The fill sits inside the slot's dark rim; on the left it leaves room for the lightning icon. */
  insetLeft: atDensity(13),
  insetRight: 3,
  insetY: 4,
  /** Pixels between two segments (the slot shows through). */
  gap: 1,
  /** The lightning icon's middle, from the slot's left edge: clear of the medal, on the slot's empty start. */
  iconX: atDensity(7),
  /** The number shows for this long after a tap on the bar. */
  numberMs: 2000,
  /** Low energy blinks the fill amber, this often (ms per half blink). */
  blinkMs: 400,
} as const

/** Energy one segment holds (100 energy = 10 segments). */
export const ENERGY_PER_SEGMENT = 10

/** The fill's tones: the energy icon's gold, and amber while low. Each segment: a lit top row, a shaded bottom row. */
export const ENERGY_COLOURS = {
  normal: { light: 0xfed98f, body: 0xefc04e, shade: 0xc39108 },
  low: { light: 0xf0a860, body: 0xd97a2e, shade: 0xa85a1c },
} as const

/** Refusal feedback on the energy bar when an action fails for lack of energy (#293). */
export const ENERGY_REFUSED = {
  shake: { px: atDensity(4), swings: 3, ms: 300 },
  flashColour: 0xc93b2b,
  flashAlpha: 0.55,
  flashMs: 360,
  iconPopScale: 1.5,
  iconPopMs: 260,
  iconGreyColour: 0x8e867c,
  iconGreyHoldMs: 600,
  iconGreyFadeMs: 300,
  note: {
    text: 'Sem energia',
    gapBelowBar: atDensity(5),
    padX: atDensity(6),
    padY: atDensity(4),
    tailWidth: atDensity(6),
    tailHeight: atDensity(4),
    tailFill: 0xf9d2ab,
    tailOutline: 0x30140f,
    delayMs: 60,
    popMs: 200,
    popFromScale: 0.6,
    holdMs: 1700,
    fadeRisePx: atDensity(4),
    fadeMs: 300,
    wobble: { px: atDensity(2), swings: 2, ms: 180 },
  },
} as const

/** The coins' paper pill at the top right: the coin icon rides its left end, the number follows it. */
export const COIN_PILL = {
  /** The coin's middle, from the pill's left edge (half of it hangs outside). */
  coinX: atDensity(2),
  /** The number's left edge, from the pill's left edge. */
  textX: atDensity(14),
  /** Room left for the coin hanging out of the pill. */
  coinOverhang: atDensity(6),
  /** The pill's round ends, kept whole when it grows for a long sum (only the middle stretches). */
  capWidth: atDensity(8),
  /** Paper kept right of the number's last digit when the pill grows. */
  textEndPad: atDensity(7),
  /** Too few réis for something (the garden gate, #139): the sum blinks this red, each blink this long. */
  short: { colour: 0xc0503a, ms: 120 },
} as const

/** The sun/moon clock under the coins (Brasília hour; later it shows rain): day from 6h to 18h. */
export const CLOCK = {
  gap: atDensity(2),
  dayFromMinute: 6 * 60,
  nightFromMinute: 18 * 60,
} as const

/**
 * The chip at the bottom centre while a tool is in hand: the tool's icon in a dark niche, what the tool holds (the
 * can's water as drops, a seed's count), and the green button that puts the tool down (it replaces "Na mão: ..." and
 * "Pronto", which sat under the Bolsa). Offsets are art px inside the chip's picture (188x52).
 */
export const TOOL_CHIP = {
  bottomMargin: atDensity(6),
  /** The niche and the button sit this far inside the chip's left and right ends. */
  inset: atDensity(3),
  /** A seed's count tag sits on the niche's upper right corner: its bottom right this far right of and below it. */
  countOut: atDensity(3),
  countDrop: atDensity(5),
  /** The niche: a slot pressed into the paper, like the bag's cells. */
  nicheKey: 'hud-nicho',
  nicheSize: atDensity(20),
  /** The drops: columns per row, and the step between drops; never more than two rows (each drop holds more). */
  dropColumns: 5,
  maxDrops: 10,
  dropStepX: 13,
  dropStepY: 15,
  /** Taken in hand: the chip rises from below the screen and overshoots a little before it settles. */
  takeUpMs: 200,
  takeUpEase: 'Back.easeOut',
  /** Put away (its check, or a tap where the tool can never work): the chip drops off the bottom of the screen. */
  /** It first jolts up this far on the frame of the touch, so the touch is answered at once (critic, PR 89 r1). */
  putAwayJolt: atDensity(1),
  putAwayDrop: atDensity(40),
  putAwayMs: 150,
  putAwayEase: 'Quad.easeIn',
  /** The put-away tool's flight into the Bolsa: quicker and lower than a harvest's, shrinking as it goes in. */
  stowFlight: { ms: 280, arc: atDensity(12), endScale: 0.8 },
} as const

/** The bottom of the HUD's top left corner (the medal's ring): what sits under the HUD starts lower. */
export const HUD_BOTTOM = HUD_MARGIN + XP_RING.size

/** Icons of the HUD (atelier icon ids). */
export const HUD_ICON = {
  energy: 'energia',
  coin: 'moeda',
  day: 'sol',
  night: 'lua',
  dropFull: 'gota-cheia',
  dropEmpty: 'gota-vazia',
  done: 'confirmar',
} as const

/** The bar beside a list that scrolls, in the menu and in the friends sheet: brown on the paper, seen at a glance. */
export const LIST_THUMB = { width: atDensity(2), colour: 0x935532 } as const

/**
 * The menu under the Nível medal (Lucas 2026-12-11): a wood sheet hung from the medal by a wood strap, below the
 * clock. On top the player's card (the name, the farm, an XP bar), a hairline, then the sound: the
 * speaker on a wood disc turns all sound on or off, and a row per group (music, ambience, effects) sets its volume in
 * segments. Sizes from MENU_SHEET_ART (density 1). While it is open the HUD's medal stands over the dim, its ring lit.
 */
export const MENU = {
  border: atDensity(MENU_SHEET_ART.border),
  padding: atDensity(MENU_SHEET_ART.padding),
  /** Space between the HUD's lowest piece (the clock) and the sheet's top. */
  belowHud: atDensity(4),
  /** The world under the menu is darker than under the bag (critique r1: the sheet must stand out). */
  dimAlpha: 0.5,
  /** The HUD medal's ring while the menu is open: lit (added to its gold). */
  litRing: 0x3a2a08,
  card: {
    height: atDensity(MENU_SHEET_ART.card + 2),
    /** The name in the button face's size, filled with the paper's ink (critique r2: dark on paper is content). */
    ink: 0x30140f,
    /** The XP bar always shows a little gold, so it reads as a bar at 0 XP (critique r2). */
    xpMinGold: 3,
    /** The farm's line is lighter than the name (ink at this alpha on the paper). */
    farmAlpha: 0.7,
    /** Between the name, the farm and the XP bar. */
    lineGap: atDensity(1),
    /** The gold inside the XP slot's rim. */
    xpInset: 2,
    /** The XP slot's ends, kept whole as it stretches to the paper. */
    xpSlice: 8,
    /** The slot's top and bottom, and what it gains in height so the numbers stand clear of its rim. */
    xpSliceY: 6,
    xpGrow: atDensity(2),
    reputationGap: atDensity(4),
  },
  divider: { gap: atDensity(MENU_SHEET_ART.dividerGap), colour: 0xc9b088, width: atDensity(0.5) },
  /** The Amigos row under the card (#165). */
  friendsRow: atDensity(MENU_SHEET_ART.friendsRow),
  sound: { row: atDensity(MENU_SHEET_ART.soundRow), iconGap: atDensity(MENU_SHEET_ART.gap) },
  sectionGap: atDensity(MENU_SHEET_ART.sectionGap),
  volume: {
    row: atDensity(MENU_SHEET_ART.volumeRow),
    rowGap: atDensity(MENU_SHEET_ART.volumeGap),
    icon: atDensity(MENU_SHEET_ART.icon),
    word: atDensity(MENU_SHEET_ART.word),
    space: atDensity(MENU_SHEET_ART.gap),
    /** The fill sits inside the slot's dark rim (like the energy bar's). */
    insetX: 3,
    insetY: 4,
    gap: 1,
    /** Rows are faded while all sound is off (they still take taps). */
    mutedAlpha: 0.45,
  },
  /** The fill of a volume: the energy bar's gold. */
  fillTones: ENERGY_COLOURS.normal,
  /** The XP bar's gold: the medal ring's. */
  xpTones: { light: XP_RING_COLOURS.goldLight, body: XP_RING_COLOURS.gold, shade: XP_RING_COLOURS.goldDark },
  /** The XP bar's empty part: paper pressed in (a cut: its top row in shadow, its bottom row lit). */
  xpEmptyTones: { light: 0xa88c66, body: 0xc7ab84, shade: 0xdcc6a0 },
  /**
   * A level not reached, or XP not had: the XP ring's empty groove, a cut (its top row in shadow, its bottom row lit),
   * so the five steps read as five cells even when empty.
   */
  emptyTones: {
    light: XP_RING_COLOURS.grooveShade,
    body: 0x7a580d,
    shade: XP_RING_COLOURS.grooveLit,
  },
} as const

/**
 * The menu's draw order (added to UI_DEPTH): over the HUD and the bag, so its dim covers the Bolsa button too. The
 * HUD's medal rises to `medal` while the menu is open, over the dim and the strap it hangs the sheet from.
 */
export const MENU_LAYER = {
  dim: 40,
  strap: 41,
  medalShadow: 42,
  medal: 43,
  medalNumber: 44,
  frame: 45,
  paper: 46,
  slot: 47,
  fill: 48,
  content: 49,
  close: 50,
  closeIcon: 51,
} as const

/** The menu's icons (atelier icon ids). */
export const MENU_ICON = {
  soundOn: 'som',
  soundOff: 'mudo',
  music: 'musica',
  ambience: 'passaro',
  effects: 'sino',
} as const

/** The menu's words (pt-BR). */
export const MENU_TEXT = {
  sound: 'Som',
  xp: (xp: number, span: number) => `${formatReis(Math.floor(xp))}/${formatReis(span)}`,
  groups: { music: 'Música', ambience: 'Ambiente', effects: 'Efeitos', voice: 'Voz' },
} as const

/**
 * The weather on the HUD (#306): the clock's icon is the sky of now (atelier icons of #308, day and night), and a tap
 * on the clock drops the weather panel from it like the menu from the medal. Icons by `WeatherKind`; where the
 * moon shows whole, it is in the phase of the night (Lucas 2026-12-26).
 */
export const WEATHER_ICON: Readonly<Record<WeatherKind, { day: string; night: (phase: MoonPhase) => string }>> = {
  limpo: { day: 'sol', night: (phase) => `lua-${phase}` },
  'poucas-nuvens': { day: 'sol-nuvem', night: (phase) => `poucas-nuvens-lua-${phase}` },
  nublado: { day: 'nublado-dia', night: () => 'nublado-noite' },
  chuva: { day: 'chuva-dia', night: () => 'chuva-noite' },
  tempestade: { day: 'tempestade-dia', night: () => 'tempestade-noite' },
  neblina: { day: 'neblina-dia', night: () => 'neblina-noite' },
  geada: { day: 'geada-dia', night: () => 'geada-noite' },
}

/** The weather panel's sizes (WEATHER_SHEET_ART at density 1) and looks. */
export const WEATHER_PANEL = {
  border: atDensity(WEATHER_SHEET_ART.border),
  padding: atDensity(WEATHER_SHEET_ART.padding),
  icon: atDensity(WEATHER_SHEET_ART.icon),
  gap: atDensity(WEATHER_SHEET_ART.gap),
  line: atDensity(WEATHER_SHEET_ART.line),
  /** An instrument's height by the lines it reads. */
  rowHeight: (lines: number) => atDensity(weatherRowHeight(lines)),
  rowGap: atDensity(WEATHER_SHEET_ART.rowGap),
  /**
   * Space between the clock's bottom and the panel's top. The panel hangs from the clock's middle by the menu's strap
   * and the clock rises over the dim, as the menu hangs from the medal (Lucas 2026-12-18); the X stays on the right.
   */
  belowHud: atDensity(4),
  dimAlpha: 0.5,
  /**
   * A line whose instrument the farm does not have yet (critic r1): its icon faint, its name a little lighter, the
   * padlock and the Nível that opens it in full ink (the useful part).
   */
  locked: { iconAlpha: 0.5, labelAlpha: 0.75 },
  /** The padlock on a locked instrument's picture, as on the shops' cells: its middle from the picture's, its scale. */
  lock: { x: 10, y: 8, scale: 0.56 },
  /** The hairline between instruments (the menu's). */
  divider: { colour: 0xc9b088, width: atDensity(0.5) },
} as const

/** The panel's draw order (added to UI_DEPTH): the menu's, so it sits over the HUD and the bag. */
export const WEATHER_LAYER = {
  dim: MENU_LAYER.dim,
  strap: MENU_LAYER.strap,
  clockShadow: MENU_LAYER.medalShadow,
  clock: MENU_LAYER.medal,
  clockIcon: MENU_LAYER.medalNumber,
  frame: MENU_LAYER.frame,
  paper: MENU_LAYER.paper,
  content: MENU_LAYER.content,
  close: MENU_LAYER.close,
  closeIcon: MENU_LAYER.closeIcon,
} as const

/** Below this the wind is calm: no arrow, no number. */
export const CALM_WIND_KMH = 1

/** The panel's words (pt-BR). */
export const WEATHER_TEXT = {
  sky: {
    limpo: 'Céu limpo',
    'poucas-nuvens': 'Poucas nuvens',
    nublado: 'Nublado',
    chuva: 'Chuva',
    tempestade: 'Tempestade',
    neblina: 'Neblina',
    geada: 'Geada',
  } satisfies Record<WeatherKind, string>,
  /** A locked line names its instrument. */
  instrument: {
    termometro: 'Termômetro',
    galo: 'Galo cata-vento',
    barometro: 'Barômetro',
    pluviometro: 'Pluviômetro',
    higrometro: 'Higrômetro',
  } satisfies Record<WeatherInstrument, string>,
  wind: 'Vento',
  calm: 'Calmo',
  rainChance: 'Chance de chuva',
  rainToday: 'Chuva hoje',
  rainWeek: 'Últimos 7 dias',
  humidity: 'Umidade',
  /** How long a plot watered now stays wet: "Solo seco em 28 h" (critic r1: plainer than "Rega dura"). */
  wetFor: 'Solo seco em',
  /** A reading the server has not sent (off the farm, or before the first forecast). */
  unknown: '-',
  locked: (nivel: number) => `Nível ${nivel}`,
  celsius: (degrees: number) => `${degrees}°C`,
  kmh: (kmh: number) => `${kmh} km/h`,
  percent: (share: number) => `${share}%`,
  mm: (mm: number) => `${mm} mm`,
  hours: (hours: number) => `${hours} h`,
} as const
