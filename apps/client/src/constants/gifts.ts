import { atDensity, GIFT_REFUSAL, type GiftRefusal } from '@ff2/shared'
import { PAPER_INK } from './ui'

/** Gifts between friends (#195): the Bolsa opens on its own tab, a paper over it picks how many and sends. */
export const GIFT_ICON = {
  /** The tab, the friends list's button and the paper's send plank wear the wrapped box. */
  gift: 'presente',
  less: 'seta-esquerda',
  more: 'seta-direita',
  /** The whole stack. */
  all: 'saco',
} as const

export const GIFT_TEXT = {
  /** The Bolsa's tab while picking. */
  tab: (name: string) => `Para ${name}`,
  /** The paper's count: how many of how many the stack holds. */
  count: (qty: number, of: number) => `${qty} de ${of}`,
  sent: (name: string) => `Presente enviado a ${name}`,
  /** To the friend, with the item's icon after the count. */
  received: (name: string, qty: number) => `${name} te mandou ${qty}`,
  /** No gifts left today (the friends list's button is faint then). */
  noneLeft: 'Volta amanhã',
  emptyBag: 'Nada para dar',
} as const

/** What the player reads when the server says no. */
export const GIFT_REFUSAL_TEXT: Record<GiftRefusal, string> = {
  [GIFT_REFUSAL.notFriend]: 'Só para amigos',
  [GIFT_REFUSAL.badQty]: 'Quantidade inválida',
  [GIFT_REFUSAL.notInBag]: 'Isso não está mais na Bolsa',
  [GIFT_REFUSAL.dailyLimit]: GIFT_TEXT.noneLeft,
}
export const GIFT_REFUSAL_FALLBACK = 'Não deu para enviar'

/** The paper over the Bolsa (the donation paper's look). */
export const GIFT_LOOK = {
  width: atDensity(136),
  padding: atDensity(8),
  lineGap: atDensity(4),
  ink: PAPER_INK,
  /** The item's icon beside the count, at this scale of its 32 px. */
  iconScale: 1,
  iconGap: atDensity(4),
  button: { w: atDensity(26), h: atDensity(20) },
  buttonGap: atDensity(4),
  /** A plank that cannot do more (one less than 1, one more than the stack) shows this faint. */
  spentAlpha: 0.45,
  /** The friends list's Presentear when no gift is left today. */
  noneLeftAlpha: 0.45,
  /** Over the Bolsa (added to UI_DEPTH), under the toast. */
  depth: 40,
} as const

/** The gift leaves: the item flies off the top of the screen. */
export const GIFT_FEEL = {
  /** Where it flies to, this far above the screen's top. */
  offTop: atDensity(24),
  flyMs: 520,
  arc: atDensity(28),
} as const
