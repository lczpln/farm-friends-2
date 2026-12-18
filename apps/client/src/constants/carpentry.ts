import { REPAIR_UNLOCK, atDensity, type RepairId, type RepairUnlock } from '@ff2/shared'

/** The Consertos tab and what a carpentry row says (#273). In-game text in pt-BR. */
export const CARPENTRY_TEXT = {
  tab: 'Consertos',
  repair: 'Consertar',
  upgrade: 'Aumentar',
  soon: 'Em breve',
  busy: 'Tio em obra',
  /** The footer's line 1: the repair and what it opens. */
  footerName: (name: string, unlock: string) => `${name} · ${unlock}`,
  /** Receipt words (the receipt's word font has capitals only). */
  ready: {
    today: 'PRONTO HOJE ÀS',
    tomorrow: 'PRONTO AMANHÃ ÀS',
    inDays: (days: number) => `PRONTO EM ${days} DIAS ÀS`,
  },
  hourMark: 'H',
  /** A running job's time left under an hour (receipt word font: capitals). */
  minuteMark: 'MIN',
  doneNote: 'JÁ CONSERTADO',
  soonNote: 'EM BREVE',
  busyNote: 'UMA OBRA DE CADA VEZ',
  levelNote: 'NÍVEL',
} as const

/** Each repair's name as the player reads it: its carpentry row, its piece's bubble and paper on the farm (#272). */
export const REPAIR_NAME: Readonly<Record<RepairId, string>> = {
  casinha: 'Casinha do cachorro',
  ponte: 'Ponte',
  monjolo: 'Monjolo',
  forno: 'Forno',
  estufa: 'Estufa',
  engenho: 'Engenho',
  viveiro: 'Viveiro',
  bica: 'Bica',
}

/** What a level opens, in a few words (the same words as the unlock seal, #274). */
export const REPAIR_UNLOCK_WORDS: Readonly<Record<RepairUnlock, string>> = {
  [REPAIR_UNLOCK.dog]: 'chega o cachorro',
  [REPAIR_UNLOCK.riverRoad]: 'o Rio da estrada',
  [REPAIR_UNLOCK.soon]: 'em breve',
  [REPAIR_UNLOCK.estufa3]: '9 canteiros',
  [REPAIR_UNLOCK.estufa4]: '16 canteiros',
  [REPAIR_UNLOCK.estufa5]: '25 canteiros',
  [REPAIR_UNLOCK.bica2Rows]: 'rega 2 fileiras',
  [REPAIR_UNLOCK.bica4Rows]: 'rega 4 fileiras',
  [REPAIR_UNLOCK.bicaAll]: 'rega a horta toda',
}

/**
 * Each repair's icon on its row and on its piece's bubble (Lucas 2026-12-18: the four "Em breve" ones drawn for #273;
 * the others are the letters' unlock icons until #278's art; the doghouse wears the house until its own).
 */
export const REPAIR_ICON: Readonly<Record<RepairId, string>> = {
  casinha: 'casa',
  ponte: 'desbloqueio-ponte',
  monjolo: 'monjolo',
  forno: 'forno',
  estufa: 'desbloqueio-estufa',
  engenho: 'engenho',
  viveiro: 'viveiro',
  bica: 'desbloqueio-bica',
}

/** The Consertos tab's icon. */
export const CARPENTRY_TAB_ICON = 'tabua'

/**
 * The carpentry rows' look (#273), screen px. A row: the repair's icon on the left; its name on top and the Consertar
 * plank (or its state) at the top right; under them its costs (réis, wood, stone, copper bars, hours), each red while
 * the Bolsa lacks it.
 */
export const CARPENTRY_LOOK = {
  iconGap: atDensity(4),
  nameTop: atDensity(2),
  /** The costs line's middle from the row's top. */
  costsMiddle: atDensity(18),
  costIconScale: 0.5,
  /** Between a cost's icon and its digits, and between two costs. */
  costGap: atDensity(1),
  costSpacing: atDensity(4),
  /** Wide enough for "Consertar" in the HUD font with a margin (CutPaper stretches the Pedir plank up to 2x). */
  plank: { w: atDensity(62), h: atDensity(12) },
  /** The plank's (and a state word's) middle from the row's top. */
  plankMiddle: atDensity(7),
  /** A locked row's padlock (the weather panel's) before its Nível, at this scale. */
  lockIcon: 'cadeado',
  lockScale: 0.5,
  lockGap: atDensity(1),
  /** A greyed row (under its Nível, Em breve, Tio busy): its icon, name and costs this faint, never red. */
  greyAlpha: 0.45,
  /** What the Bolsa lacks turns this red (the order board's short ink). */
  shortInk: 0xb3412f,
  /** A touched row's wash (only while touched, fading out), and the hairline between rows. */
  selected: { colour: 0xfde3c6, alpha: 0.8, fadeMs: 250 },
  rule: { width: atDensity(0.5), colour: 0xc9b088 },
  /** A done row's check, at the plank's place. */
  doneIcon: 'confirmar',
  doneScale: 0.75,
  /** A running job's bar at the plank's place. */
  bar: {
    width: atDensity(48),
    height: atDensity(10),
    rim: atDensity(1),
    paper: atDensity(1),
    colours: {
      ink: 0x30140f,
      paper: 0xf9d2ab,
      paperLight: 0xfde3c6,
      track: 0xe5b27b,
      fill: 0x8a9a48,
      fillLight: 0xc0cc78,
      fillDark: 0x5c6a2c,
    },
  },
  /** A running bar never looks empty (critic r2): at least this share shows filled. */
  barMinShare: 0.06,
  /** The footer's left and right margin on the paper (critic r2: 12 px of air). */
  footerInset: atDensity(6),
  /** On a refusal the row's short costs pulse (Lucas 2026-12-18: Tio still says why in his box). */
  shortPulse: { scale: 1.15, ms: 180, repeats: 2 },
  /** How often an open sheet redraws a running job's bar (ms). */
  barRefreshMs: 1000,
} as const

/** How taking a job feels (#273): costs fly from the HUD into the row, then the sheet closes and Tio speaks. */
export const CARPENTRY_FEEL = {
  /** The view glides so Tio's head stands this far down the screen, above the sheet. */
  tioFromTop: 0.16,
  /** Wood and stone icons that fly, at most (one per 10 below that). */
  maxMaterialsFlying: 5,
  /** After the last cost lands, the sheet closes this long after. */
  closeAfterMs: 250,
  /** Tio walks out to the village gate this fast (tiles a second), then fades away. */
  leaveTilesPerSecond: 2.4,
  fadeMs: 400,
} as const
