/**
 * Prices of everything beyond crops (docs/design/economy-balance.md). Pure data + formulas, no I/O.
 *
 * One rule prices every purchase: **days of a casual player's income at the unlock level** (DAY below). A price of
 * 1.5 DAY at level 20 means "what a casual player earns in a day and a half at level 20". That keeps every new thing
 * a goal for the casual player and keeps prices on the same scale as the crop ladder (crops-balance.md, section 6).
 *
 * Things that make money (animals, fruit trees, food workshops) are priced by their payback: what they earn per day,
 * also in DAY, against what they cost. They must pay back, but slowly, and add less than crops do.
 */
import { CASUAL_INCOME_PER_DAY, CRAFT_MAX_LEVEL, CRAFT_XP_BASE, type EnergyAction } from './economy-rules'
import { nice } from './ladder'

export const INCOME_LEVELS = [...CASUAL_INCOME_PER_DAY.keys()].sort((a, b) => a - b)
export const LATE_GROWTH = 1.05 // income growth per level past the last measured level

function income(level: number): number {
  const value = CASUAL_INCOME_PER_DAY.get(level)
  if (value === undefined) throw new Error(`no measured income at level ${level}`)
  return value
}

/** Casual player's income per day at a level, interpolated geometrically between the measured levels. */
export function day(level: number): number {
  const lo = INCOME_LEVELS[0]!
  const hi = INCOME_LEVELS[INCOME_LEVELS.length - 1]!
  if (level <= lo) return income(lo)
  if (level >= hi) return income(hi) * LATE_GROWTH ** (level - hi)
  const a = Math.max(...INCOME_LEVELS.filter((k) => k <= level))
  const b = Math.min(...INCOME_LEVELS.filter((k) => k >= level))
  if (a === b) return income(a)
  const t = (level - a) / (b - a)
  return income(a) * (income(b) / income(a)) ** t
}

/** A price in réis: `days` of a casual player's income at `level`, rounded to a friendly number. */
export function price(days: number, level: number): number {
  if (days <= 0) return 0
  return nice(days * day(level))
}

// --- Raw materials: what the shop pays (sell) and what the fair asks (buy, dear, 40 a day) ---
// Building materials are for building: they sell for little, so gathering never beats farming for money.
export const MATERIALS: Readonly<Record<string, readonly [name: string, sell: number, fair: number]>> = {
  madeira: ['Madeira', 5, 15],
  pedra: ['Pedra', 6, 20],
  argila: ['Argila', 4, 12],
  areia: ['Areia', 2, 8],
  calcario: ['Calcário', 8, 25],
  minerio: ['Minério de ferro', 20, 60],
  quartzo: ['Quartzo', 30, 90],
  capim: ['Capim (feno)', 3, 10],
}

// --- Tools (design 6e: no durability, tiers). The wooden tier is the starting kit. ---
// Bought from the village blacksmith (coins only) or made at your own forge (bars + charcoal + a third of the coins).
export type ToolId = 'enxada' | 'regador' | 'machado' | 'picareta' | 'vara'
/** id: [name, what each tier does: madeira, ferro, aço, aço temperado] */
export const TOOLS: Readonly<Record<ToolId, readonly [name: string, tiers: readonly string[]]>> = {
  enxada: ['Enxada', ['1 canteiro', '3 em linha', '5 em cruz', '3×3']],
  regador: ['Regador', ['10 cargas', '20 cargas, 3 em linha', '40 cargas, 5 em cruz', '80 cargas, 3×3']],
  machado: [
    'Machado',
    ['árvore pequena', '+ árvore grande', '+ madeira de lei (ipê, jatobá)', '+ arranca toco num golpe'],
  ],
  picareta: [
    'Picareta',
    ['pedra, argila, calcário', '+ minério de ferro', '+ quartzo e camada funda', '+ ouro e pedras raras'],
  ],
  vara: [
    'Vara de pescar',
    ['anel normal', 'anel +15 %, lança mais longe', 'anel +30 %, peixe grande', 'anel +45 %, pirarucu'],
  ],
}
export const TOOL_IDS = Object.keys(TOOLS) as ToolId[]
type ToolTier = readonly [name: string, level: number, days: number, bars: number, charcoal: number, energy: number]
/** [tier name, level, DAY per tool, iron bars, charcoal, energy factor for that tool's work] */
export const TOOL_TIERS: readonly ToolTier[] = [
  ['Madeira', 1, 0, 0, 0, 1.0],
  ['Ferro', 8, 0.5, 3, 2, 0.85],
  ['Aço', 18, 0.6, 6, 6, 0.7],
  ['Aço temperado', 30, 0.8, 10, 12, 0.55],
]
export const OWN_FORGE_COIN_SHARE = 1 / 3 // with your own forge you pay a third of the coins and bring bars and charcoal
export const TOOL_ACTIONS: Readonly<Record<ToolId, readonly EnergyAction[]>> = {
  enxada: ['till'],
  regador: ['water'],
  machado: ['cut_small', 'cut_big'],
  picareta: ['rock'],
  vara: ['cast'],
}

// --- Beds (design 6g: 1.1x, 1.3x, 1.6x, 2x; Lucas 2026-12-06: sleep at any hour, naps included, to refill) ---
// In bed, energy comes back at economy-rules SLEEP_REGEN x the bed's multiplier; awake at AWAKE_REGEN.
type Bed = readonly [name: string, level: number, days: number, planks: number, wool: number, sleepRegen: number]
export const BEDS: readonly Bed[] = [
  ['Esteira', 1, 0, 0, 0, 1.1],
  ['Cama de madeira', 9, 0.6, 12, 0, 1.3],
  ['Cama com colchão de lã', 22, 0.8, 20, 8, 1.6],
  ['Cama de jacarandá com colcha', 32, 1.2, 30, 16, 2.0],
]

// --- Animals (design 6h). Shelters are repairs with 3 sizes; offspring fill a shelter for free over time. ---
// gross = value produced per animal per day, in DAY at its unlock level; feed = share of gross spent on feed when
// bought (pasture and home-made hay cost only work).
export type Animal = readonly [
  name: string,
  level: number,
  shelter: string,
  shelterDays: number,
  animalDays: number,
  product: string,
  everyDays: number,
  gross: number,
  feed: number,
]
export const ANIMALS: readonly Animal[] = [
  ['Galinha', 6, 'Galinheiro', 0.8, 0.12, 'Ovo', 1, 0.03, 0.3],
  ['Abelha (colmeia)', 12, 'Apiário', 0.6, 0.3, 'Mel', 2, 0.04, 0.0],
  ['Cabra', 14, 'Cabril', 0.8, 0.35, 'Leite de cabra', 1, 0.04, 0.3],
  ['Vaca', 17, 'Curral', 1.0, 0.6, 'Leite', 1, 0.05, 0.3],
  ['Ovelha', 22, 'Aprisco', 0.8, 0.4, 'Lã', 3, 0.04, 0.3],
]
/** [capacity, cost factor on the shelter's base, levels after the animal's unlock] */
export const SHELTER_SIZES: readonly (readonly [capacity: number, factor: number, after: number])[] = [
  [4, 1, 0],
  [8, 2, 6],
  [12, 4, 12],
]
export const OFFSPRING_EVERY_DAYS = 7 // with good care, one young per species per week until the shelter is full
type UtilityAnimal = readonly [name: string, level: number, shelter: string, days: number, upkeep: number, what: string]
/** [name, level, shelter, DAY all-in, upkeep DAY per day, what it does] */
export const UTILITY_ANIMALS: readonly UtilityAnimal[] = [
  ['Cachorro', 4, 'Casinha (com a cerca)', 0.0, 0.01, 'filhote do cachorro do Tio Cedinho; guarda contra ladrão'],
  ['Gato', 8, 'Celeiro', 0.2, 0.005, 'afasta ratos do celeiro'],
  ['Cavalo', 15, 'Estábulo', 2.0, 0.02, 'anda 1,6× mais rápido; viagens a amigos longe'],
]
/** [level, DAY in petiscos]: alert 1..5 */
export const DOG_TRAINING: readonly (readonly [level: number, days: number])[] = [
  [4, 0.3],
  [8, 0.4],
  [12, 0.5],
  [18, 0.6],
  [25, 0.8],
]

// --- Fruit trees and vines (design 6c; crops-balance.md section 3). Planted on a tile, not a plot. ---
export type Tree = readonly [
  name: string,
  level: number,
  saplingDays: number,
  firstFruitDays: number,
  everyDays: number,
  grossPerHarvest: number,
  maxOnFarm: number,
]
export const TREES: readonly Tree[] = [
  ['Uva (parreira)', 12, 0.25, 3, 1, 0.025, 6],
  ['Jabuticabeira', 18, 0.3, 5, 2, 0.05, 4],
  ['Laranjeira', 22, 0.35, 6, 2, 0.05, 6],
  ['Mangueira', 28, 0.4, 7, 2, 0.06, 4],
]
export const IN_SEASON_SHARE = 0.5 // fruit only in its season: about half the year

// --- Workshops (design 6e). Building materials are made for repairs; food workshops add value to crops. ---
type WorkshopOutput = readonly [output: string, workshop: string, inputs: string, hours: number, makes: number]
export const WORKSHOP_OUTPUTS: readonly WorkshopOutput[] = [
  ['Tábua', 'Bancada', '2 madeira', 0.5, 1],
  ['Carvão', 'Carvoaria', '5 madeira', 12, 3],
  ['Barra de ferro', 'Forja', '2 minério + 2 carvão', 2, 1],
  ['Tijolo', 'Olaria', '2 argila + 1 madeira', 4, 4],
  ['Telha', 'Olaria', '2 argila + 1 madeira', 4, 3],
  ['Cal', 'Forno', '3 calcário + 1 madeira', 6, 2],
  ['Vidro', 'Forno', '2 quartzo + 1 areia + 2 carvão', 4, 1],
  ['Fubá', 'Monjolo', '1 milho', 1, 2],
  ['Queijo minas', 'Cozinha', '4 leite', 24, 1],
]
export const MATERIAL_MARKUP = 1.3 // processed building material sells for inputs x this (still low: it is for building)
export const FOOD_MARKUP = 1.4 // processed food sells for inputs x this (design 6f: processed is worth more)
/** Crops that a food workshop takes, the workshop, and the repair that opens it (REPAIRS or WORKSHOPS). */
export const PROCESSING: Readonly<Record<string, string>> = {
  Milho: 'monjolo',
}
type Workshop = readonly [name: string, level: number, days: number, wood: number, stone: number]
/** Workshops that are not in the repair list. */
export const WORKSHOPS: readonly Workshop[] = [
  ['bancada', 3, 0.5, 10, 0],
  ['carvoaria', 8, 0.8, 20, 30],
  ['olaria', 12, 1.0, 30, 40],
  ['forja', 15, 1.2, 30, 60],
  ['cozinha', 17, 0.8, 40, 40],
]
export const WORKSHOP_SLOT_DAY = 0.4 // each extra slot: this x 2^k DAY at the workshop's level (first comes with it)
export const WORKSHOP_MAX_SLOTS = 4

// --- Food (design 6g). Energy is not scarce after day 2, so dishes give buffs, not just energy. ---
export const FOOD_CAP = [100, 3] as const // "satisfeito": at most 100 energy from food every 3 h
// Cooking skill (Lucas 2026-12-06): every recipe is known from the start, shown in the kitchen with its level; making
// it needs that cooking level. Cooking a dish gives cooking XP; cooking is one of the four crafts and uses their curve
// (economy-rules.ts, docs/design/levels.md). It spends no energy, so it gives no farm XP directly.
export const COOKING_MAX_LEVEL = CRAFT_MAX_LEVEL
export const COOKING_XP_BASE = CRAFT_XP_BASE // total cooking XP for cooking level L = COOKING_XP_BASE x (L - 1)^2
export const COOKING_XP_PER_DISH = [4, 3] as const // a dish gives a + b x its cooking level
// Buffs: one per kind at a time (a stronger one replaces a weaker one); they last real minutes, also offline.
export const BUFF_KINDS = ['pesca', 'corte', 'mineração', 'lavoura', 'xp', 'sono', 'andar', 'sorte', 'visita'] as const
type Recipe = readonly [
  dish: string,
  cookingLevel: number,
  ingredients: string,
  energy: number,
  buffKind: string,
  buff: string,
  hours: number,
]
export const RECIPES: readonly Recipe[] = [
  ['Fruta ou legume cru', 0, '1 colheita', 5, '—', '—', 0],
  ['Ovo cozido', 1, '1 ovo', 10, '—', '—', 0],
  ['Pamonha', 1, '2 milho', 30, 'lavoura', 'plantar e regar −20 % energia', 1],
  ['Cuscuz', 2, '2 fubá + 1 ovo', 30, 'corte', 'cortar árvore −20 % energia', 1],
  ['Peixe frito', 3, '2 peixe + 1 fubá', 35, 'pesca', 'janela da fisgada +20 %', 1],
  ['Bolo de fubá', 3, '2 fubá + 2 ovo + 1 leite', 45, 'xp', '+10 % XP de colheita', 2],
  ['Galinhada', 6, '1 milho + 2 ovo + 1 cenoura', 55, 'lavoura', 'plantar e regar −30 %; rega dura +20 %', 2],
  ['Moqueca de peixe', 7, '3 peixe + 1 tomate + 1 abóbora', 60, 'pesca', 'fisgada +40 %, peixe grande +15 %', 3],
]

// --- Left out of the beta (#326, owner 2026-12-16) ---
// Cassava, sugarcane and coffee come back after the beta at Nível 60, 84 and 100 (docs/design/crops-future.md), with the
// workshops below and the dishes that use them. Bring them back by moving these lines into the lists above; the sims
// read only the lists above. Nothing replaces them in the beta (the owner: "vamos deixar sem nada").
export const AFTER_BETA_WORKSHOP_OUTPUTS: readonly WorkshopOutput[] = [
  ['Café torrado', 'Forno', '1 café', 2, 1],
  ['Rapadura', 'Engenho', '1 cana', 6, 2],
  ['Farinha', 'Casa de farinha', '1 mandioca', 4, 3],
  ['Doce de leite', 'Cozinha', '3 leite + 1 rapadura', 6, 2],
]
/** Crops of the after-the-beta workshops: crop -> workshop (PROCESSING's shape). */
export const AFTER_BETA_PROCESSING: Readonly<Record<string, string>> = {
  Café: 'forno',
  Cana: 'engenho',
  Mandioca: 'casa de farinha',
}
export const AFTER_BETA_WORKSHOPS: readonly Workshop[] = [['casa de farinha', 30, 1.0, 80, 40]]
export const AFTER_BETA_RECIPES: readonly Recipe[] = [
  ['Caldo de mandioca', 2, '2 mandioca + 1 couve', 35, 'mineração', 'quebrar pedra −20 % energia', 1],
  ['Tutu de feijão', 4, '3 feijão + 1 farinha', 50, 'corte', '−30 % energia; 1 em 4 árvores dá +1 madeira', 2],
  ['Canjica', 4, '2 milho + 1 leite + 1 rapadura', 40, 'sono', 'cama +0,3× no próximo sono', 8],
  ['Pão de queijo', 5, '1 farinha + 1 queijo + 1 ovo', 50, 'pesca', 'fisgada +30 %, anel +10 %', 2],
  [
    'Feijão tropeiro',
    5,
    '2 feijão + 1 farinha + 1 ovo + 1 couve',
    60,
    'mineração',
    '−30 % energia; 1 em 5 pedras dá minério',
    2,
  ],
  ['Café com rapadura', 7, '1 café torrado + 1 rapadura', 25, 'andar', 'anda 1,3× mais rápido', 2],
  ['Doce de leite', 8, '1 doce de leite', 35, 'visita', 'visitas à mesa ganham reputação', 3],
  ['Queijo com doce de laranja', 9, '1 queijo + 2 laranja + 1 rapadura', 45, 'sorte', '+1 chance de colheita ★★', 2],
  [
    'Mesa farta (para 4)',
    10,
    'feijão tropeiro + galinhada + pão de queijo + café',
    80,
    'xp',
    '+15 % XP de tudo para quem comer à mesa',
    3,
  ],
]

export function cookingXpForLevel(level: number): number {
  return COOKING_XP_BASE * (level - 1) ** 2
}

export function cookingXpPerDish(dishLevel: number): number {
  const [a, b] = COOKING_XP_PER_DISH
  return a + b * dishLevel
}

export const FOOD_SELL_MARKUP = 1.3 // a dish sells for its ingredients x this; cooking pays for buffs, not for money

// --- Tio Cedinho's big repairs: timers (design 4; coins and materials in economy-rules REPAIRS) ---
export const REPAIR_HOURS: Readonly<Record<string, number>> = {
  poço: 1,
  cerca: 0,
  celeiro: 4,
  ponte: 8,
  monjolo: 4,
  forno: 6,
  casa: 24,
  estufa: 12,
  engenho: 12,
  viveiro: 6,
  bica: 8,
}
export const MUTIRAO_CUT = 0.1 // each friend's hand takes 10 % off the timer, one hand per friend per day, at most half

// --- Fair (Tia Lurdinha's NPC stall): 6 new items a day ---
/** [item, price rule] */
export const FAIR: readonly (readonly [item: string, rule: string])[] = [
  ['Semente rara ★★ (colheita sai ★★)', '3× a semente comum'],
  ['Muda de árvore frutífera (antes do viveiro)', '1,5× a muda do viveiro'],
  ['Peça de conserto (tábua, telha, prego, vidro)', '2,5× o valor de venda'],
  ['Madeira e pedra (até 40 de cada por dia)', '3× o valor de venda'],
  ['Isca boa', '40 réis × nível de vara'],
  ['Decoração da semana', '0,3–2 DIA no nível do jogador'],
  ['Procura-se: compra 2–3 produtos do dia', 'paga 1,5–2× o preço da venda, até 20 unidades'],
]

// --- Decoration: the biggest open sink (design 6f). Pure looks, sorted in families with sets. ---
/** [family, examples, DAY at the player's level when bought] */
export const DECOR_FAMILIES: readonly (readonly [family: string, examples: string, days: number])[] = [
  ['Pequenos', 'vaso de flor, banco, lampião, placa com nome', 0.1],
  ['Médios', 'caramanchão, carrinho de mão, espantalho enfeitado, fonte', 0.4],
  ['Grandes', "capela de quintal, gazebo, moinho de vento, roda d'água", 1.5],
  ['Sazonais (festa junina, Natal)', 'bandeirinhas, fogueira, presépio; só na época', 0.5],
]

// --- Village restoration (design 6, 7): the endless sink ---
// Each region rebuilds the village together. Each work has stages; each stage asks the region for coins and
// goods. A player's donations count on their "Livro de Ouro": tier n needs DONATION_TIER_BASE x growth^n réis.
export const VILLAGE_WORKS = ['Coreto', 'Praça', 'Capela', 'Escola', 'Ponte grande', 'Mercado coberto', 'Estação']
export const DONATION_TIER_BASE = 5_000
export const DONATION_TIER_GROWTH = 1.6
export const DONATION_REWARDS = 'reputação +2 por faixa, placa no coreto, decoração exclusiva a cada 3 faixas, título'

export function donationTierCost(tier: number): number {
  return nice(DONATION_TIER_BASE * DONATION_TIER_GROWTH ** tier)
}

export function toolPrice(tier: number): number {
  const [, level, days] = TOOL_TIERS[tier]!
  return price(days, level)
}

export function shelterPrice(animal: Animal, size: number): number {
  const [, level, , shelterDays] = animal
  const [, factor, after] = SHELTER_SIZES[size]!
  return price(shelterDays * factor, level + after)
}

/** Réis per animal per day after bought feed. */
export function animalNetPerDay(animal: Animal): number {
  const [, level, , , , , , gross, feed] = animal
  return day(level) * gross * (1 - feed)
}

export function treeNetPerDay(tree: Tree): number {
  const [, level, , , every, gross] = tree
  return ((day(level) * gross) / every) * IN_SEASON_SHARE
}

/** What a purchase does, as the spending simulation understands it. */
export type GoalEffect =
  | { kind: 'tool'; tool: ToolId; tier: number }
  | { kind: 'bed'; multiplier: number }
  | { kind: 'shelter'; animal: number; capacity: number }
  | { kind: 'utility'; upkeep: number }
  | { kind: 'workshop'; name: string }
  | { kind: 'none' }

export interface Goal {
  kind: string
  name: string
  level: number
  coins: number
  wood: number
  stone: number
  effect: GoalEffect
}

/** Wood and stone a shelter of size index `size` takes, per size step. */
const SHELTER_MATERIAL_PER_SIZE = 20
const PLANKS_TO_WOOD = 2

/** Every finite purchase as one list. */
export function goals(): Goal[] {
  const out: Goal[] = []
  for (const tool of TOOL_IDS) {
    TOOL_TIERS.forEach(([tierName, level], tier) => {
      if (!tier) return
      out.push({
        kind: 'ferramenta',
        name: `${TOOLS[tool][0]} de ${tierName.toLowerCase()}`,
        level,
        coins: toolPrice(tier),
        wood: 0,
        stone: 0,
        effect: { kind: 'tool', tool, tier },
      })
    })
  }
  for (const [name, level, days, planks, , multiplier] of BEDS.slice(1)) {
    out.push({
      kind: 'cama',
      name,
      level,
      coins: price(days, level),
      wood: planks * PLANKS_TO_WOOD,
      stone: 0,
      effect: { kind: 'bed', multiplier },
    })
  }
  ANIMALS.forEach((a, i) => {
    SHELTER_SIZES.forEach(([capacity, , after], size) => {
      const material = SHELTER_MATERIAL_PER_SIZE * (size + 1)
      out.push({
        kind: 'abrigo',
        name: `${a[2]} p/ ${capacity}`,
        level: a[1] + after,
        coins: shelterPrice(a, size),
        wood: material,
        stone: material,
        effect: { kind: 'shelter', animal: i, capacity },
      })
    })
  })
  for (const [name, level, , days, upkeep] of UTILITY_ANIMALS) {
    out.push({
      kind: 'animal útil',
      name,
      level,
      coins: price(days, level),
      wood: 0,
      stone: 0,
      effect: { kind: 'utility', upkeep: day(level) * upkeep },
    })
  }
  for (const [level, days] of DOG_TRAINING) {
    out.push({
      kind: 'adestrar cão',
      name: `petiscos (nível ${level})`,
      level,
      coins: price(days, level),
      wood: 0,
      stone: 0,
      effect: { kind: 'none' },
    })
  }
  for (const [name, level, days, wood, stone] of WORKSHOPS) {
    out.push({
      kind: 'oficina',
      name,
      level,
      coins: price(days, level),
      wood,
      stone,
      effect: { kind: 'workshop', name },
    })
  }
  return out
}

export function slotPrice(workshopLevel: number, k: number): number {
  return price(WORKSHOP_SLOT_DAY * 2 ** k, workshopLevel)
}
