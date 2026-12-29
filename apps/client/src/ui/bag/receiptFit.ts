import { formatReis } from '../formatReis'
import type { Deal } from './footerDeal'

/** What stands in a receipt's row besides its words. */
export const RECEIPT_ROW = { gap: 4, icon: 24 } as const
/** A struck full total beside the one paid: the room on each side, and how far its line reaches past it. */
export const STRUCK_TOTAL = { gap: 5, over: 3 } as const

/** The item's name has its row to itself: up to the paper's edges, so "Semente de feijão-de-corda" keeps its spacing. */
export const NAME_WIDTH = 296
/** A recipe: its name, what it gives and takes long, then up to three ingredients beside the dish. */
export const RECIPE = {
  nameY: 262,
  summaryY: 286,
  heroX: 42,
  centreY: 337,
  left: 86,
  right: 280,
  gap: 27,
  countWidth: 54,
  countGap: 7,
} as const

/** The words' room on the wide plank, clear of its edges. */
export const PLANK_ROOM = 274
export const PLANK_EDGES = 14
/** The material an action burns, after its label on the plank. */
export const MATERIAL_COST = { icon: 30, dotWidth: 10, countWidth: 22, before: 10, after: 8, gap: 4 } as const

/** Whether an ingredient's name stands beside its icon in the label face, its letters at most 1 px closer. */
export function ingredientFits(nameWidth: number, name: string, room: number): boolean {
  return nameWidth - (name.length - 1) + RECEIPT_ROW.gap + RECEIPT_ROW.icon <= room
}

/** How a trade changed by reputation is written so that no letter is ever squeezed. */
export interface ReceiptFit {
  /** The total row says "Total" before its numbers. */
  worded: boolean
  /** "99 × 4.300" has whole spaces around its "×". */
  spaced: boolean
}

export const ROOMY: ReceiptFit = { worded: true, spaced: true }

/**
 * Decided by the largest trade of the item (`most` units), never by the quantity picked: nothing may come and go
 * while the finger holds plus.
 */
export function receiptFit(
  { unit, bonus = 0 }: Extract<Deal, { kind: 'price' }>,
  most: number,
  room: { sum: number; total: number },
  widthOf: (text: string, small?: boolean) => number,
): ReceiptFit {
  const full = formatReis(most * unit)
  // A sale's bonus may give the total a digit more than the full one has.
  const paid = formatReis(Math.round(most * unit * (1 + bonus)))
  const total = widthOf('Total') + widthOf(full, true) + widthOf(paid)
  const between = 3 * RECEIPT_ROW.gap + 2 * STRUCK_TOTAL.gap + RECEIPT_ROW.icon
  return {
    worded: total + between <= room.total,
    spaced: widthOf(most + ' × ' + formatReis(unit)) <= room.sum,
  }
}
