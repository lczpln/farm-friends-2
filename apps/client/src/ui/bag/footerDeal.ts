import { FOOTER_TEXT } from '../../constants/ui'
import type { PerkPrice } from './perkPrice'
import { formatReis } from '../formatReis'

/**
 * What a bag view says about a selected entry (#350), so the footer can show what the next tap moves and how that
 * amount is made:
 * - `price`: `qty` units at `unit` réis each (a stack, one unit, a pack of seeds), `total` when
 *   the player has a discount or a sale bonus, on the whole trade (`bonus` is the share a sale gains);
 * - `locked`: not yet for this Nível, at the price it will cost;
 * - `note`: no amount, only words (not for sale, sold out, already owned);
 * - `makes`: `give` units turn into `get` of something else, no réis ("6 DÃO 3 BARRAS", smelting #173).
 */
export type Deal =
  | { kind: 'price'; qty: number; unit: number; total?: number; bonus?: number; perk?: PerkPrice }
  | { kind: 'locked'; level: number; amount: number }
  | { kind: 'note'; words: string }
  | { kind: 'makes'; give: number; get: number; words: string }

/** One piece of the receipt: digits are drawn in the `recibo` font, words in `nome`'s capitals. */
export interface ReceiptPart {
  kind: 'digits' | 'word'
  text: string
}

/** Réis a priced deal moves. */
export function dealTotal({ qty, unit, total }: Extract<Deal, { kind: 'price' }>): number {
  return total ?? qty * unit
}

/** Whether the receipt keeps room for the reputation tag, on show or not yet (too small to change the total). */
export function isTagged(deal: Deal): boolean {
  return deal.kind === 'price' && (deal.total !== undefined || deal.perk !== undefined)
}

/** The footer's content: the name alone on line 1; the receipt on the left of line 2 and the amount on its right. */
export interface FooterContent {
  name: string
  receipt: readonly ReceiptPart[]
  /** Réis the next tap moves; none hides the amount and its coin. */
  amount?: number
}

/** Digits grouped by thousands with a dot, like every amount in réis ("1.725"). */
export function receiptDigits(value: number): ReceiptPart {
  return { kind: 'digits', text: formatReis(value) }
}

const word = (text: string): ReceiptPart => ({ kind: 'word', text })

/** The footer for an entry named `name` with this deal. The receipt is never empty ("esquerda nunca vazia", Lucas). */
export function footerContent(name: string, deal: Deal): FooterContent {
  switch (deal.kind) {
    case 'price':
      return {
        name,
        receipt:
          deal.qty === 1
            ? [receiptDigits(1), word(FOOTER_TEXT.unit)]
            : [receiptDigits(deal.qty), word(FOOTER_TEXT.times), receiptDigits(deal.unit)],
        amount: dealTotal(deal),
      }
    case 'locked':
      return { name, receipt: [word(FOOTER_TEXT.level), receiptDigits(deal.level)], amount: deal.amount }
    case 'note':
      return { name, receipt: [word(deal.words)] }
    case 'makes':
      return {
        name,
        receipt: [receiptDigits(deal.give), word(FOOTER_TEXT.makes), receiptDigits(deal.get), word(deal.words)],
      }
  }
}

/** A stack's deal: what all of it moves at `unit` each, or "not for sale" when nothing buys it. */
export function stackDeal(qty: number, unit: number | undefined): Deal {
  return unit === undefined ? { kind: 'note', words: FOOTER_TEXT.notForSale } : { kind: 'price', qty, unit }
}
