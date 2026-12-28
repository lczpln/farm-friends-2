import type { Decoration, ForgeTool } from '@ff2/shared'

export const MYSTERY_COLOUR = 0x563423
export const MYSTERY_NAME = '???'

const SEED_HINTS: Record<string, string> = {
  feijao: 'Cresce em vagens',
  couve: 'Folhas de sobra',
  melancia: 'Mata a sede',
  cenoura: 'Cresce no escuro',
  amendoim: 'Guarda dois grãos',
  girassol: 'Procura o sol',
  milho: 'Tem barba e palha',
  abobora: 'Rasteja na horta',
  batata: 'Tem muitos olhos',
  tomate: 'Verde antes de maduro',
  morango: 'Sementes por fora',
  'batata-doce': 'Doçura na terra',
  'milho-pipoca': 'Estoura no fogo',
  cebola: 'Veste muitas capas',
  algodao: 'Macio como nuvem',
}

export const seedHint = (id: string) => SEED_HINTS[id] ?? 'Brota na horta'

const FISHING_HINTS: Record<string, string> = {
  'ferramenta-vara-bronze': 'Aguenta mais puxões',
  'ferramenta-vara-prata': 'Pra brigas de peso',
  'isca-massa': 'Tem cheiro de roça',
  'isca-viva': 'Faz a água mexer',
  'isca-boa': 'Pra bocas maiores',
  'isca-tucunare': 'Segredo da campeã',
}
export const fishingHint = (itemId: string) => FISHING_HINTS[itemId] ?? 'Pra fisgar mais'

export const TOOL_HINT: Record<ForgeTool, string> = {
  regador: 'Mata a sede da horta',
  enxada: 'Abre novos sulcos',
  picareta: 'Enfrenta pedra dura',
  machado: 'Abre caminho na mata',
}

export function decorationHint(piece: Decoration) {
  if (piece.effects.some((e) => e === 'luz')) return 'Brilha à noite'
  if (piece.effects.some((e) => e === 'som')) return 'Dá pra ouvir'
  if (piece.effects.some((e) => e === 'toque')) return 'Responde ao toque'
  if (piece.effects.some((e) => e === 'mexe')) return 'Ganha movimento'
  if (piece.season) return 'Em clima de festa'
  if (piece.family === 'Grandes') return 'Chama a atenção'
  return 'Um mimo pro sítio'
}

/** Shared wording for the shop receipt and its single action. */
export const SHOP_TEXT = {
  seed: 'SEMENTE',
  /** A tree seed's own line, so its name is never taken for a fruit tree's (Lucas 2026-12-27). */
  treeSeed: 'ÁRVORE DE LENHA',
  crateToday: 'Sementes de hoje',
  crateAlways: 'Sementes sem limite',
  shipping: 'Envio à meia-noite',
  stall: 'Na banca',
  sale: 'Venda imediata',
  repairs: 'Obras do sítio',
  running: 'Em andamento',
  done: 'Já consertado',
  buy: 'Comprar',
  sell: 'Vender',
  send: 'Enviar',
  take: 'Retirar',
  store: 'Guardar',
  plant: 'Plantar',
  use: 'Usar',
  place: 'Colocar',
  soldOut: 'Esgotado',
  full: 'Bolsa cheia',
  level: (level: number) => `Libera no nível ${level}`,
  plantLevel: (level: number) => `Nível ${level}`,
  plantLocked: (level: number) => `Plantio libera no nível ${level}`,
  priceOfOne: 'Preço de cada',
  priceBand: (min: string, max: string) => `de ${min} a ${max}`,
  missing: (n: string) => (n === '1' ? 'Falta 1 real' : `Faltam ${n} réis`),
} as const

/** How a trade answers on the sheet (Lucas 2026-12-25, "na hora e somando"), in ms from the server's answer. */
export const TRADE_FEEL = {
  /** The plank's check stays at least this long... */
  doneMs: 200,
  /** ...until a second press can no longer be a double tap (from the first press)... */
  doubleTapMs: 320,
  /** ...and, when another stack came into the sold one's place, until the player has seen it (critic). */
  nextStackMs: 250,
  /** The other stacks wait for the sold one to shrink away, then move up. */
  closeUp: { delayMs: 90, ms: 120 },
  /** Trades this close together add up in one amount. */
  rowMs: 2000,
} as const

/** The action plank from the press to the check: held down, darker and a little lower, so it never looks stuck. */
export const PLANK_LOOK = {
  tint: 0xb98a5e,
  scale: 0.96,
  sink: 2,
  check: 'confirmar',
  checkFrom: 0.4,
  checkMs: 140,
} as const
