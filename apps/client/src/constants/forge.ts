import {
  atDensity,
  forgedToolName,
  ORE_ITEM_ID,
  type ForgeRefusal,
  type ForgeTool,
  type SmeltRefusal,
} from '@ff2/shared'

/** Dona Cida's forge piece on the village map (art/pieces/forja.json). */
export const FORGE_PIECE = 'forja'

/** The forge's bubble and Bolsa tab: the copper bar, what the forge works (#170). */
export const FORGE_ICON = 'barra-cobre'

const SHORT_OF: Readonly<Record<string, string>> = {
  [ORE_ITEM_ID.diamond]: 'Faltam diamantes',
  [ORE_ITEM_ID.amethyst]: 'Faltam ametistas',
}

/** Dona Cida's forge (#170): the Bolsa's 'Forja' tab, one slot per tool, with the next tier on its receipt. */
export const FORGE_TEXT = {
  tab: 'Forja',
  orderTab: 'Encomenda',
  heading: 'Ferramentas',
  lowBalance: 'Faltam réis',
  /** What the tier is made of is short: bars, or the diamond tools' gems. */
  needMaterial: (itemId: string) => SHORT_OF[itemId] ?? 'Faltam barras',
  /** "Regador de cobre": the tool at a tier. */
  toolAt: forgedToolName,
  forge: 'Forjar',
  /** On the plank held down while Dona Cida hammers. */
  forging: 'Forjando',
  /** The plank on the board at her door, any hour (#171). */
  order: 'Encomendar',
  /** A tool already ordered, paid, not taken from the mailbox yet. */
  ordered: 'Encomendada',
  arrives: 'No correio às 5h',
  /** It came: the envelope waits in the mailbox. */
  collect: 'Retire no correio',
  /** The Bolsa footer's notes, in its capitals font. */
  orderedNote: 'ENCOMENDADA',
  maxedNote: 'NO MÁXIMO',
  /** The toast once the order is paid. */
  orderedToast: (tool: ForgeTool, tier: number) => `${FORGE_TEXT.toolAt(tool, tier)} chega às 5h no correio`,
  /** Instead of Forjar while the tier's Nível is not reached. */
  level: (level: number) => `Libera no nível ${level}`,
  maxed: 'No máximo',
  /** The toast when the new tool lands in the Bolsa. */
  done: (tool: ForgeTool, tier: number) => `${FORGE_TEXT.toolAt(tool, tier)}!`,
  closed: 'A forja está fechada',
} as const

/** What a refusal from the server says (the client checks first, so these are rare). */
export const FORGE_REFUSAL_TEXT: Readonly<Record<ForgeRefusal, string>> = {
  'forja-fechada': FORGE_TEXT.closed,
  'no-maximo': FORGE_TEXT.maxed,
  nivel: 'Ainda não',
  'faltam-reis': 'Faltam réis',
  'falta-material': 'Falta material',
  encomendada: 'Já encomendada',
  'longe-do-quadro': 'Chegue mais perto do mural',
}

/** The upgrade's feel: coins and bars fly to Dona Cida, her hammer beats, then the new tool flies into the Bolsa. */
export const FORGE_FEEL = {
  /** Bars or gems that fly (never more than FEEL.maxCoinsFlying). */
  maxMaterialFlying: 3,
  /** Hammer beats on the anvil, this far apart (the issue's martelo x3). */
  beats: 3,
  beatMs: 180,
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
} as const

/** What she makes besides tools: the 'Enfeites' tab. */
export const CRAFT_TEXT = {
  tab: 'Enfeites',
  heading: 'Enfeites de encomenda',
  hint: 'Brilha à noite',
  most: (owned: number) => `Você já tem ${owned}`,
  /** One line, so the paper stays clear of the sheet's X; its icon says what comes. */
  ordered: (isToday: boolean) => `Chega ${isToday ? 'hoje' : 'amanhã'} às 5h`,
} as const

/** The Fundir tab's icon: copper ore, what goes in (#173). */
export const SMELT_ICON = ORE_ITEM_ID.copper

/** Smelting at the forge (#173): the 'Fundir' tab next to 'Forja', one slot per ore the player has. */
export const SMELT_TEXT = {
  tab: 'Fundir',
  heading: 'Minérios',
  ready: 'No correio às 5h',
  working: 'Em andamento',
  notEnough: 'Falta minério',
  lowBalance: FORGE_TEXT.lowBalance,
  emptyTitle: 'Sem minério',
  /** The footer: "6 DÃO 3 BARRAS" (capitals font). */
  bars: 'BARRAS',
  bar: 'BARRA',
  /** A single ore: one more makes a bar. */
  oneShort: 'FALTA UM',
  oneShortToast: 'Precisa de 2 minérios',
  /** Once the ore is left: before 05:00 the bars come that same morning. */
  readyTomorrow: 'Barras no correio amanhã às 5h',
  readyToday: 'Barras no correio hoje às 5h',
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

/** The smelt's feel: coins and ore fly into the forge's fire, the fire flares, the bellows then the anvil. */
export const SMELT_FEEL = {
  /** Ores that fly (FEEL.maxCoinsFlying at most). */
  maxOresFlying: 6,
  /** Coins that fly to pay her: one per bar, up to this many. */
  maxCoinsFlying: 5,
  /** The fire's flare once the ore is in (the issue's 400 ms). */
  flareMs: 400,
  /** The anvil's ring comes this long after the bellows. */
  anvilAfterMs: 220,
  /** While bars wait for 05:00 the first of them floats just over the coals (critic r1, r2: not up the chimney), bobbing. */
  waiting: { above: atDensity(5), bob: atDensity(1), bobMs: 900, scale: 0.75 },
} as const
