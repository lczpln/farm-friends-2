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
    forestStumpPulled: 'toco',
    gift: 'presente',
    luck: 'pozinho-sorte',
    forestPlanted: 'broto',
    buildHelp: 'tabua',
    villageOrder: 'carta',
  },
} as const

/**
 * The details page's words, said as the wiki says them (Lucas 2026-12-24), in one or two rows each. A bonus reads on
 * from its number ("até 10% de desconto nas lojas").
 */
export const REPUTATION_WORDS = {
  bonuses: {
    theft: 'mais rápido\nao roubar',
    sale: 'a mais na\ntia e na Ana',
    shop: 'de desconto\nnas lojas',
    orders: 'a mais nas\nencomendas',
  },
  actions: {
    theft: 'Roube um amigo',
    forestFelled: 'Corte uma árvore\ndo Morro',
    forestStumpPulled: 'Arranque um toco\ndo Morro',
    gift: 'Dê um presente',
    luck: 'Jogue pozinho\nde boa sorte',
    forestPlanted: 'Plante no Morro',
    buildHelp: 'Ajude numa obra',
    villageOrder: 'Entregue uma\nencomenda',
  },
  /** Before a bonus the player does not have yet. */
  upTo: 'até',
} as const

/**
 * The reputation's details (#685): the Profile's bar goes up to the page's top and one card hangs under it, with a tab
 * under each half of the bar (left Malandro, right Gente Boa). It opens on the player's side; only one side shows at a
 * time (Lucas 2026-12-24: less on screen at once). The night's drift and the thefts that do not count are in the wiki.
 */
export const REPUTATION_PAGE = {
  bar: { trackY: atDensity(9), height: atDensity(21) },
  /** Between the back arrow's row and the bar. */
  top: atDensity(4),
  card: {
    tab: atDensity(15),
    /** The closed tab stands this much lower. */
    closedDrop: atDensity(2),
    /** Clear px at the outer end of the first rows: round corners. */
    corner: [4, 2, 1, 1],
    pad: atDensity(5),
    /** The paper's drawn edge. */
    line: 2,
    cut: { x: 6, y: 24 },
    outline: '#30140f',
    /** Multiplies the parchment: each side's own paper, and the closed tab's. */
    tint: { bad: '#ffe8c0', good: '#e9f7cc' },
    closedTint: '#d3b48c',
    shade: { x: 2, y: 3, alpha: 0.28 },
  },
  /** What the side gives: two tiles, each an icon, the number and the rest of the phrase, middles from the body's top. */
  bonus: {
    icon: atDensity(13),
    number: atDensity(30),
    word: atDensity(43),
    upToGap: atDensity(3),
    height: atDensity(62),
  },
  /** What moves the score: rows at least this tall, a thin rule above each; what the paper can't hold is scrolled to. The thumb
   * keeps `thumbGap` clear all round; the rows leave it room on both sides, so nothing jumps as the tabs turn. */
  action: { row: atDensity(22), wordsGap: atDensity(4), foot: atDensity(1.5), thumbGap: atDensity(2) },
  /** Two rows of words stand closer than their line; and from one row's middle to the next one's. */
  words: { spacing: -4, step: 20 },
  rule: 0xc9a97c,
  ink: { bad: 0x7a2410, good: 0x2f5a1c },
  feel: {
    barMs: 240,
    cardRise: atDensity(8),
    cardMs: 200,
    cardDelayMs: 60,
    turnPx: atDensity(8),
    turnMs: 150,
    turnAlpha: 0.4,
  },
} as const
