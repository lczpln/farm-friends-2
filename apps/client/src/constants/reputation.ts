import { atDensity, type ReputationTitle } from '@ff2/shared'

/** The Profile's reputation row (#646, Lucas's approved mockup): the title, a two-sided track and one moving number. */
export const REPUTATION_BAR = {
  /** The whole section under the XP bar. */
  height: atDensity(33),
  /** Room for the thief at the left end and the heart at the right. */
  iconRoom: atDensity(15),
  iconSize: atDensity(13),
  trackHeight: atDensity(6),
  /** Middle of the track, and top of the numbers under it, from the section's top. */
  trackY: atDensity(18),
  scaleY: atDensity(23),
  zeroWidth: 2,
  /** The number's paper tab. */
  marker: { height: atDensity(9), padding: atDensity(3), radius: 5 },
  colours: {
    rim: 0x30140f,
    marker: 0xffe2c7,
    bad: { light: 0xffc27a, body: 0xf0822c, shade: 0xb9551a },
    good: { light: 0x9bd35c, body: 0x5a9c33, shade: 0x3b6d24 },
  },
  scaleAlpha: 0.75,
  /** The small face has no "+": the one before the +100 is drawn, its arms this long, this far from the number. */
  plus: { arm: 6, thick: 2, gap: 3, ink: 0x5a2c18 },
  /** The wood "i" under the heart: a tap on the bar opens its details (#685). */
  infoY: atDensity(30.5),
  /** A new score seen as the menu opens slides from the last one shown. */
  slideMs: 450,
} as const

/** A small wood disc with an "i", in the sheets' round button's colours; one letter per screen px. */
export const REPUTATION_INFO = {
  key: 'reputacao-info',
  rows: [
    '.......oooooo.......',
    '.....oooooooooo.....',
    '....oolllllllboo....',
    '...oollboooobbboo...',
    '..oollbbowwobbbboo..',
    '.oollbbbowwobbbbboo.',
    '.ollbbbboooobbbbbbo.',
    'oolbbbbooooobbbbbdoo',
    'oolbbbbowwwobbbbbdoo',
    'oolbbbbowwwobbbbbdoo',
    'oolbbbboowwobbbbbdoo',
    'oolbbbbbowwobbbbbdoo',
    'oolbbbbbowwobbbbbdoo',
    '.obbbbboowwoobbbddo.',
    '.oobbbbowwwwobbddoo.',
    '..oobbbowwwwobddoo..',
    '...oobbooooooddoo...',
    '....oobdddddddoo....',
    '.....oooooooooo.....',
    '.......oooooo.......',
  ],
  colours: { o: 0x30140f, b: 0xbb6d39, l: 0xd58148, d: 0x723018, w: 0xfff4dc },
} as const

export const GOOD_ICON = 'coracao'

export const REPUTATION_TEXT = {
  label: 'Reputação',
  title: {
    topBad: 'Rei dos Ladrões',
    bad: 'Malandro',
    neutral: 'Neutro',
    good: 'Gente Boa',
    topGood: 'Coração de Ouro',
  } satisfies Record<ReputationTitle, string>,
} as const

/** The tag beside a price that reputation changed. */
export const PERK_TAG = {
  width: 90,
  height: 40,
  notch: 9,
  hole: 3,
  /** The rows' middles; the hole sits on the upper one, clear of the title's whole width. */
  percentY: -8,
  labelY: 9,
  good: { fill: 0xa9d873, light: 0xc9ee98, rim: 0x3f6f24, label: REPUTATION_TEXT.title.good },
  bad: { fill: 0xf2b544, light: 0xffd883, rim: 0x8a4f12, label: REPUTATION_TEXT.title.bad },
} as const

/** Icons of the details page, all of them already in the game. */
export const REPUTATION_ICONS = {
  bonuses: { theft: 'relogio', sale: 'moeda', shop: 'saco', orders: 'carta' },
  actions: {
    theft: 'mao-pegar',
    forestFelled: 'machado',
    gift: 'presente',
    forestPlanted: 'broto',
    buildHelp: 'tabua',
    villageOrder: 'carta',
  },
  night: 'lua',
} as const

/** The details page's words, in the capitals of the `nome` font: two short rows each. */
export const REPUTATION_WORDS = {
  bonuses: {
    theft: 'TEMPO DE\nROUBO',
    sale: 'BANCA DA TIA\nPAGA MAIS',
    shop: 'DESCONTO\nNAS LOJAS',
    orders: 'ENCOMENDAS\nPAGAM MAIS',
  },
  actions: {
    theft: 'ROUBAR DE\nUM AMIGO',
    forestFelled: 'CORTAR\nNO MORRO',
    gift: 'PRESENTEAR\nCADA AMIGO',
    forestPlanted: 'PLANTAR\nNO MORRO',
    buildHelp: 'AJUDAR EM\nUMA OBRA',
    villageOrder: 'ENTREGAR\nENCOMENDA',
  },
  /** Before the most a side can give: a bigger share, or a shorter time. */
  most: 'MÁX',
  least: 'MÍN',
  theftNote: 'NÃO CONTA SE\nO DONO\nRECUPERAR',
  night: 'TODA NOITE VOLTA\nUM POUCO AO ZERO',
  /** The score now and after midnight. */
  tonight: (from: string, to: string) => `${from} → ${to}`,
} as const

/**
 * The reputation's details (#685): the Profile's bar goes up to the page's top and each end gets a card under it, so
 * left is Malandro and right is Gente Boa all the way down. A card says what its side gives now and at most, then what
 * moves the score its way. Screen px designed at density 1.
 */
export const REPUTATION_PAGE = {
  /** The title rides over the bar's number, clear of the thief's hat; the track's middle and the block's height. */
  bar: { titleY: -3, trackY: atDensity(17), height: atDensity(26) },
  /** Between the back arrow's row and the bar. */
  top: atDensity(2),
  card: {
    /** The two cards share the line between them, right under the bar's zero. */
    width: atDensity(73.5),
    height: atDensity(150),
    shared: 2,
    /** Clear px at the outer end of the first rows: round corners. */
    corner: [4, 2, 1, 1],
    head: atDensity(12),
    pad: atDensity(2.5),
    /** Where each card is cut from the parchment, so they do not show the same grain. */
    cut: { bad: { x: 12, y: 120 }, good: { x: 150, y: 24 } },
    outline: '#30140f',
    /** Multiplies the parchment: the side the player is on wears its colour, the other stays plain paper. */
    tint: { bad: '#ffe0a0', good: '#dff0b4' },
    offHead: { light: 0xcdb08c, body: 0xb3946f, shade: 0x8f7352 },
    shade: { x: 2, y: 3, alpha: 0.28 },
  },
  bonus: {
    top: atDensity(15.5),
    step: atDensity(31.5),
    icon: atDensity(16),
    wordsX: atDensity(18),
    /** The bar under the icon with what the player has on it; past its end, on the paper, the most there is. */
    barTop: atDensity(17),
    barWidth: atDensity(33),
    barHeight: atDensity(11),
    mostGap: atDensity(2.5),
  },
  /** A thin rule between what a side gives and what leads to it. */
  rule: { y: atDensity(78.5), colour: 0xa8845c },
  action: { top: atDensity(81), step: atDensity(17), icon: atDensity(13), wordsX: atDensity(14.5) },
  /** Rows of the small capitals stand closer than their line. */
  wordsSpacing: -6,
  /** Under "Roubar de um amigo", in line with its words. */
  noteTop: atDensity(115),
  noteAlpha: 0.8,
  night: { height: atDensity(16), gap: atDensity(2) },
  ink: { bad: 0x7a2410, good: 0x2f5a1c },
  feel: { barMs: 240, cardRise: atDensity(8), cardMs: 200, cardDelayMs: 60, fillDelayMs: 180, fillMs: 420 },
} as const
