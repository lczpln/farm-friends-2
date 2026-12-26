import {
  brazilClock,
  brazilDay,
  DAY_MS,
  DANILO_NOTE,
  itemInfo,
  priceAtQuality,
  type EpochMs,
  type Payout,
  type StallSale,
  type StallSlot,
} from '@ff2/shared'
import { SALES_NOTE } from '../constants/gateStall'
import { formatReis } from '../ui/formatReis'

/** A row of a slip: an item with up to two lines of words, then a figure per column. */
export interface SlipRow {
  itemId: string
  quality: number
  words: readonly [string] | readonly [string, string]
  figures: readonly string[]
}

/** What a sale slip says. */
export interface Slip {
  heading: string
  /** The printed date and hour, if it has one. */
  stamp?: { date: string; hour: string }
  place: string
  columns: readonly SlipColumn[]
  rows: readonly SlipRow[]
  totalLabel: string
  total: number
  /** How many things it lists, when that is not its rows. */
  count?: string
  /** This line under the total, on a slip of money still elsewhere; else the bar code and rubber stamp of money handed over. */
  footnote?: string
  /** The money is taken with the tap that closes it: these words ask for it, and the stamp lands on that tap. */
  collect?: string
}

export interface SlipColumn {
  label: string
  /** Where it stands on the slip (art px): its left edge for the first, its right edge for the others. */
  x: number
}

/** The paper a slip hangs on: who left it and what they say. */
export interface SlipNote {
  title: string
  message: string
  slip: Slip
}

const SOLD_COLUMNS: readonly SlipColumn[] = [
  { label: 'PRODUTO', x: 24 },
  { label: 'QTD', x: 154 },
  { label: 'UNIT', x: 210 },
  { label: 'TOTAL', x: 278 },
]
const BUYER_COLUMNS: readonly SlipColumn[] = [
  { label: 'QUEM COMPROU', x: 24 },
  { label: 'QTD', x: 210 },
  { label: 'TOTAL', x: 278 },
]

const nameOf = (itemId: string): string => (itemInfo(itemId)?.name ?? itemId).toUpperCase()

const dateOf = (day: number): string => new Date(day * DAY_MS).toISOString().slice(0, 10).split('-').reverse().join('/')

function soldRow(itemId: string, quality: number, qty: number, unit: number): SlipRow {
  return {
    itemId,
    quality,
    words: [nameOf(itemId)],
    figures: [formatReis(qty), formatReis(unit), formatReis(unit * qty)],
  }
}

const unitsOf = (counts: readonly number[]): string => SALES_NOTE.units(counts.reduce((sum, n) => sum + n, 0))

/** Danilo's midnight payment for the shipping box. */
export function payoutNote({ day, items, reis }: Payout): SlipNote {
  return {
    title: DANILO_NOTE.title,
    message: 'Levei tudo e deixei os réis!',
    slip: {
      heading: 'CUPOM DE VENDA',
      stamp: { date: dateOf(day), hour: '00:00' },
      place: 'CAIXA DA FAZENDA',
      columns: SOLD_COLUMNS,
      rows: items.map(({ itemId, quality, qty }) =>
        soldRow(itemId, quality, qty, priceAtQuality(itemInfo(itemId)?.sellPrice ?? 0, quality)),
      ),
      totalLabel: 'Total recebido',
      total: reis,
    },
  }
}

/** The réis collected at one's own stall, slot by slot (#765). */
export function collectedNote(sold: readonly StallSlot[], reis: number, now: EpochMs): SlipNote {
  const { hour, minute } = brazilClock(now)
  const two = (n: number) => String(n).padStart(2, '0')
  return {
    title: SALES_NOTE.title,
    message: SALES_NOTE.collected,
    slip: {
      heading: SALES_NOTE.heading,
      stamp: { date: dateOf(brazilDay(now)), hour: `${two(hour)}:${two(minute)}` },
      place: SALES_NOTE.place,
      columns: SOLD_COLUMNS,
      rows: sold.map(({ itemId, quality, sold: qty, price }) => soldRow(itemId, quality, qty, price)),
      count: unitsOf(sold.map(({ sold: qty }) => qty)),
      totalLabel: SALES_NOTE.total,
      total: reis,
      collect: SALES_NOTE.collect,
    },
  }
}

/** Who bought what while the owner was away; the réis still wait at the stall (`waiting`). */
export function stallSalesNote(sales: readonly StallSale[], waiting: number): SlipNote {
  return {
    title: SALES_NOTE.title,
    message: SALES_NOTE.away,
    slip: {
      heading: SALES_NOTE.heading,
      place: SALES_NOTE.place,
      columns: BUYER_COLUMNS,
      rows: sales.map(({ itemId, name, qty, reis }) => ({
        itemId,
        quality: 0,
        words: [nameOf(itemId), name],
        figures: [formatReis(qty), formatReis(reis)],
      })),
      count: unitsOf(sales.map(({ qty }) => qty)),
      totalLabel: SALES_NOTE.waiting,
      total: waiting,
      footnote: SALES_NOTE.where,
    },
  }
}
