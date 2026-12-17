import { atDensity, BAR_ITEM_ID, ORE_ITEM_ID, type ForgeRefusal, type ForgeTool, type SmeltRefusal } from '@ff2/shared'
import { PAPER_INK } from './ui'
import { TIER_NAMES } from './wilds'

/** Dona Cida's forge piece on the village map (art/pieces/forja.json). */
export const FORGE_PIECE = 'forja'

/** The farmer stops this far from the board at the forge door before its Forja tab opens (#171). */
export const FORGE_BOARD_STAND_TILES = 1.2

/** The forge's bubble and Bolsa tab: the copper bar, what the forge works (#170). */
export const FORGE_ICON = 'barra-cobre'

/** Dona Cida's forge (#170): the Bolsa's 'Forja' tab, one slot per tool, and a paper above it with the next tier. */
export const FORGE_TEXT = {
  tab: 'Forja',
  /** "Regador de bronze": the tool at a tier. */
  toolAt: (tool: ForgeTool, tier: number) => `${FORGE_TOOL_NAMES[tool]} de ${TIER_NAMES[tier] ?? TIER_NAMES.at(-1)}`,
  forge: 'Forjar',
  /** The plank on the board at her door, any hour (#171). */
  order: 'Encomendar',
  /** A tool already ordered, paid, waiting for midnight. */
  ordered: 'Encomendada',
  arrives: 'Chega à meia-noite',
  /** The Bolsa footer's notes, in its capitals font. */
  orderedNote: 'ENCOMENDADA',
  maxedNote: 'NO MÁXIMO',
  /** The toast once the order is paid. */
  orderedToast: (tool: ForgeTool, tier: number) => `${FORGE_TEXT.toolAt(tool, tier)} chega à meia-noite`,
  /** Danilo's note line heading the tools he brought. */
  noteHeading: 'Encomenda da Dona Cida:',
  /** Instead of Forjar while the tier's Nível is not reached. */
  level: (level: number) => `Nível ${level}`,
  maxed: 'No máximo',
  /** The toast when the new tool lands in the Bolsa. */
  done: (tool: ForgeTool, tier: number) => `${FORGE_TEXT.toolAt(tool, tier)}!`,
  missingReis: (shortBy: string) => `Faltam ${shortBy} réis`,
  missingBars: (shortBy: number, barItem: string) =>
    `Falta${shortBy === 1 ? '' : 'm'} ${shortBy} ${shortBy === 1 ? 'barra' : 'barras'} de ${BAR_METAL_NAMES[barItem] ?? ''}`,
  closed: 'A forja está fechada',
} as const

/** The forge's tools by name (pt-BR). */
export const FORGE_TOOL_NAMES: Readonly<Record<ForgeTool, string>> = {
  regador: 'Regador',
  enxada: 'Enxada',
  picareta: 'Picareta',
  machado: 'Machado',
}

const BAR_METAL_NAMES: Readonly<Record<string, string>> = {
  [BAR_ITEM_ID.copper]: 'cobre',
  [BAR_ITEM_ID.silver]: 'prata',
  [BAR_ITEM_ID.gold]: 'ouro',
}

/** What a refusal from the server says (the client checks first, so these are rare). */
export const FORGE_REFUSAL_TEXT: Readonly<Record<ForgeRefusal, string>> = {
  'forja-fechada': FORGE_TEXT.closed,
  'no-maximo': FORGE_TEXT.maxed,
  nivel: 'Ainda não',
  'faltam-reis': 'Faltam réis',
  'faltam-barras': 'Faltam barras',
  encomendada: 'Já encomendada',
  'longe-do-quadro': 'Chegue mais perto do quadro',
}

/** The paper above the Bolsa with the chosen tool's next tier (GiftPaper's look). */
export const FORGE_LOOK = {
  width: atDensity(136),
  padding: atDensity(8),
  lineGap: atDensity(4),
  ink: PAPER_INK,
  /** A cost the purse or the Bolsa cannot pay shows in this brick red. */
  shortInk: 0xa8432c,
  /** Between a cost's icon and its number, and between the réis and the bars. */
  iconGap: atDensity(2),
  costGap: atDensity(10),
  /** Wide enough for Encomendar (#171). */
  button: { w: atDensity(68), h: atDensity(20) },
  /** Forjar while the tier waits for its Nível: faint, a tap says why. */
  lockedAlpha: 0.45,
  /** Above the Bolsa's tabs, never over the slots. */
  aboveBag: atDensity(4),
  /** Over the Bolsa (added to UI_DEPTH), under the toast. */
  depth: 40,
} as const

/** The upgrade's feel: coins and bars fly to Dona Cida, her hammer beats, then the new tool flies into the Bolsa. */
export const FORGE_FEEL = {
  /** Bars that fly (never more than FEEL.maxCoinsFlying). */
  maxBarsFlying: 3,
  /** Hammer beats on the anvil, this far apart (the issue's martelo x3, 250 ms). */
  beats: 3,
  beatMs: 250,
  /** Dona Cida's squash on each beat. */
  beatSquash: { x: 1.06, y: 0.94, ms: 90 },
  /** While the Forja is open the view glides so Dona Cida's head stands this share down the screen, above the papers. */
  cidaFromTop: 0.24,
  /** On each beat the forge piece hops (world px), sparks fly off its anvil and its fire flares (critic r1). */
  hop: atDensity(1),
  hopMs: 80,
  /** Where the anvil and the fire are, from the forja piece's pivot (world px, as PIECE_LIGHTS' forge). */
  anvil: { x: 22, y: 22 },
  fire: { x: 55, y: 5 },
  sparks: 4,
  /** Short light streaks (critic r2: 2 px orange dots vanished on the orange brick). */
  spark: {
    width: atDensity(1),
    length: atDensity(2),
    colours: [0xfff4c0, 0xffe27a, 0xfffbe8],
    rise: atDensity(14),
    spread: atDensity(10),
    ms: 320,
  },
  /** The fire's bloom picture (BLOOM_LOOK.forge): punched to `peak` x its scale at the strike, back over `peakMs`, gone by `ms`. */
  flare: { scale: 1.4, peak: 1.5, peakMs: 120, alpha: 1, ms: 320 },
  /** A missing amount blinks red this many times. */
  blinks: 2,
  blinkMs: 120,
} as const

/** The Fundir tab's icon: copper ore, what goes in (#173). */
export const SMELT_ICON = ORE_ITEM_ID.copper

/** Smelting at the forge (#173): the 'Fundir' tab next to 'Forja', one slot per ore the player has. */
export const SMELT_TEXT = {
  tab: 'Fundir',
  emptyTitle: 'Sem minério',
  /** The footer's name line while no ore is selected (under it, "2 DÃO 1 BARRA"). */
  choose: 'Escolha um minério',
  /** The footer: "6 DÃO 3 BARRAS" (capitals font). */
  bars: 'BARRAS',
  bar: 'BARRA',
  /** A single ore: one more makes a bar. */
  oneShort: 'FALTA UM',
  oneShortToast: 'Precisa de 2 minérios',
  /** Once the ore is left: before 05:00 the bars come that same morning. */
  readyTomorrow: 'Barras prontas amanhã às 5h',
  readyToday: 'Barras prontas hoje às 5h',
  /** On the farm after 05:00: "Dona Cida deixou 3 barras de cobre na sua Bolsa". */
  delivered: (qty: number, barItem: string) =>
    `Dona Cida deixou ${qty} ${qty === 1 ? 'barra' : 'barras'} de ${BAR_METAL_NAMES[barItem] ?? ''} na sua Bolsa`,
} as const

const ORE_METAL_ORDER: readonly string[] = [ORE_ITEM_ID.copper, ORE_ITEM_ID.silver, ORE_ITEM_ID.gold]

/** Ores in the tab's order: copper, silver, gold. */
export function oreOrder(itemId: string): number {
  return ORE_METAL_ORDER.indexOf(itemId)
}

/** What a smelt refusal says (forge refusals keep their own words). */
export const SMELT_REFUSAL_TEXT: Readonly<Record<SmeltRefusal, string>> = {
  ...FORGE_REFUSAL_TEXT,
  'nao-e-minerio': 'Isso não se funde',
  'falta-minerio': SMELT_TEXT.oneShortToast,
}

/** The smelt's feel: ore flies from its slot into the forge's fire, the fire flares, the bellows then the anvil. */
export const SMELT_FEEL = {
  /** Ores that fly (FEEL.maxCoinsFlying at most). */
  maxOresFlying: 6,
  /** The fire's flare once the ore is in (the issue's 400 ms). */
  flareMs: 400,
  /** The anvil's ring comes this long after the bellows. */
  anvilAfterMs: 220,
  /** While bars wait for 05:00 the first of them floats just over the coals (critic r1, r2: not up the chimney), bobbing. */
  waiting: { above: atDensity(5), bob: atDensity(1), bobMs: 900, scale: 0.75 },
} as const
