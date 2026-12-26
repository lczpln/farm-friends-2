import { formatReis } from '../formatReis'
import type { Deal } from './footerDeal'

/** What stands in a receipt's row besides its words. */
export const RECEIPT_ROW = { gap: 4, icon: 24 } as const
/** A struck full total beside the one paid: the room on each side, and how far its line reaches past it. */
export const STRUCK_TOTAL = { gap: 5, over: 3 } as const

/** How a discounted purchase is written so that no letter is ever squeezed. */
export interface ReceiptFit {
  /** The total row says "Total" before its numbers. */
  worded: boolean
  /** "99 × 4.300" has whole spaces around its "×". */
  spaced: boolean
}

export const ROOMY: ReceiptFit = { worded: true, spaced: true }

/**
 * Decided by the largest purchase of the item (`most` units), never by the quantity picked: nothing may come and go
 * while the finger holds plus.
 */
export function receiptFit(
  { unit }: Extract<Deal, { kind: 'price' }>,
  most: number,
  room: { sum: number; total: number },
  widthOf: (text: string, small?: boolean) => number,
): ReceiptFit {
  const full = formatReis(most * unit)
  const total = widthOf('Total') + widthOf(full, true) + widthOf(full)
  const between = 3 * RECEIPT_ROW.gap + 2 * STRUCK_TOTAL.gap + RECEIPT_ROW.icon
  return {
    worded: total + between <= room.total,
    spaced: widthOf(most + ' × ' + formatReis(unit)) <= room.sum,
  }
}
