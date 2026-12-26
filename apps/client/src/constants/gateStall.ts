import { atDensity } from '@ff2/shared'
import { PAPER_INK } from './ui'

/**
 * The stall before each farm's gate on the trail (#756, art and look A by Lucas 2026-12-25). Places are in art px from
 * the stall's foot, for its picture (art/pieces/banca-porteira.json); times in ms.
 */
export const GATE_STALL = {
  pieces: {
    open: 'placa-banca-aberta',
    closed: 'placa-banca-fechada',
    crate: 'caixote-banca',
    lamp: 'lampiao-banca',
  },
  icon: 'barraquinha',
  /** The sign nailed on the counter's front: ABERTO while something is for sale. */
  sign: { x: -11, y: 4 },
  /** The lamp under the awning (Lucas 2026-12-25): lit at night while the stall is open. */
  lamp: { x: 4, y: -35 },
  /**
   * A slot's crate and the item in it: the first slot's place and the way to the next one. `item` is the middle of its
   * small icon, which stands in the crate behind the crate's front.
   */
  goods: { crate: { x: -26.4, y: -31 }, item: { x: -25.9, y: -37.2 }, step: { x: 13.3, y: 6.65 } },
  /**
   * Where one stands to use it, in tiles from its foot: before the counter's left end, clear of the sign and the goods;
   * the next place while somebody stands within `standApartTiles` of the one before.
   */
  standAt: [
    { u: -0.55, v: 1.05 },
    { u: -1.35, v: 1.05 },
    { u: -0.85, v: 1.85 },
  ],
  standApartTiles: 0.6,
  /** What hangs on the stall sorts over it in these steps: the sign, the lamp, then for each slot its item and its crate. */
  overStep: 0.0002,
  /** The items in the crates are the icons at this share of their size, so a pixel stays a pixel. */
  goodsShrink: 2,
  goodsKeyPrefix: 'banca-item:',
  /** The sign swings round its middle to its other side as the stall opens or closes. */
  turn: { ms: 320, hopPx: atDensity(2) },
  /** A slot filled or emptied while one looks: it pops in or shrinks away. */
  pop: { inMs: 260, outMs: 160 },
  /** The thought with a coin over the owner's own stall while réis wait there (Lucas 2026-12-25). */
  balloon: {
    icon: 'balao-moeda',
    /** Its last small bubble ends here in the 32 px icon: the balloon hangs from this point. */
    tip: { x: 8.5 / 32, y: 1 },
    /** That point, from the stall's foot. */
    at: { x: 10, y: -90 },
    bob: atDensity(1),
    bobMs: 1600,
    inMs: 260,
    popScale: 1.2,
    popMs: 180,
    outline: { width: atDensity(1), colour: PAPER_INK },
    overLightMap: 2,
    /** A finger lands around it, not on its pixels. */
    tapPadPx: atDensity(6),
  },
} as const

/** The slip of the stall's sales (#765). */
export const SALES_NOTE = {
  title: 'Da sua banca',
  collected: 'Vendas prontas pra coletar',
  total: 'Total',
  collect: 'Toque para coletar',
  units: (n: number) => (n === 1 ? '1 item' : `${n} itens`),
  heading: 'VENDAS DA BANCA',
  place: 'NA TRILHA',
} as const

/** Words of the stall's sheets, for its owner and for who buys. */
export const GATE_STALL_TEXT = {
  ownTab: 'Sua banca',
  ownHeading: 'Sua banca na trilha',
  offerTab: 'Bolsa',
  offerHeading: 'O que vai pra banca?',
  offerEmpty: 'Nada para vender',
  put: 'Pôr à venda',
  full: 'Banca cheia',
  take: 'Retirar',
  collect: 'Coletar',
  collectAll: 'Coletar tudo',
  toCollect: 'Pra coletar',
  soldUnits: (n: number) => (n === 1 ? '1 vendido' : `${n} vendidos`),
  withSold: (name: string, sold: number) => `${name} · ${sold === 1 ? '1 vendida' : `${sold} vendidas`}`,
  onStall: (qty: number, price: string) => `${qty} na banca · ${price}`,
  alsoCollects: (reis: string) => `e coleta ${reis}`,
  bagChange: (held: number, after: number) => `Bolsa ${held} → ${after}`,
  nothingToCollect: 'Nada vendido ainda',
  empty: 'Banca vazia',
  emptyHint: 'Ponha algo da Bolsa',
  choose: 'Escolher da Bolsa',
  tabOf: (owner: string) => `Banca de ${owner}`,
  buyHeading: 'À venda na porteira',
  soldOut: 'Tudo vendido',
  todayHere: (bought: number, limit: number) => `Hoje: ${bought} de ${limit} nesta banca`,
  todayAll: (bought: number, limit: number) => `Hoje: ${bought} de ${limit} em bancas`,
  dayLimit: 'Limite de hoje',
  closed: (owner: string) => `A banca de ${owner} está fechada.`,
} as const

/** Why the server said no, in the player's words (a refusal not listed only sounds). */
export const GATE_STALL_REFUSAL: Readonly<Record<string, string>> = {
  'stall-gone': 'Esse item saiu da banca',
  'stall-seller-limit': 'Essa banca já vendeu muito hoje',
  'stall-buyer-day-limit': 'Você já comprou o limite de hoje',
  'stall-buyer-stall-limit': 'Você já comprou o limite daqui hoje',
  'stall-already-owned': 'Você já tem essa vara',
  'stall-full': 'Sua banca está cheia',
  'stall-nothing-to-collect': 'Nada pra coletar',
  'stall-not-enough-items': 'A quantidade mudou',
  'stall-empty-slot': 'Esse item saiu da banca',
  'too-far': 'Chegue mais perto da banca',
}

/** Prices are picked in round steps: about this many presses from the band's end to end. */
export const PRICE_PRESSES = 10
export const PRICE_STEPS = [1000, 500, 250, 100, 50, 25, 10, 5, 1] as const

/** The "+" of a free slot on the owner's sheet (art px). */
export const FREE_SLOT = {
  key: 'banca-livre',
  side: 32,
  arm: atDensity(5),
  thick: atDensity(2),
  ink: 0x9b6a45,
} as const
