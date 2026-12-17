import { atDensity, GIFT_REFUSAL, type GiftRefusal } from '@ff2/shared'
import { PAPER_INK } from './ui'

/** Gifts between friends (#195): the Bolsa opens on its own tab, a paper over it picks how many and sends. */
export const GIFT_ICON = {
  /** The tab, the friends list's button and the paper's send plank wear the wrapped box. */
  gift: 'presente',
} as const

export const GIFT_TEXT = {
  /** The Bolsa's tab while picking. */
  tab: (name: string) => `Para ${name}`,
  /** The paper's count: how many, big, then how many the stack holds, small (critic r1). */
  count: (qty: number) => String(qty),
  of: (of: number) => `de ${of}`,
  /** The paper's planks: words, not arrows or the sack (which reads as the Bolsa, critic r1). */
  less: '-',
  more: '+',
  all: 'Tudo',
  send: 'Enviar',
  /** Beside the faint Presentear once today's gifts are spent (critic r1). */
  spent: (most: number) => `${most}/${most}`,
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
  [GIFT_REFUSAL.friendBagFull]: 'A Bolsa do amigo está cheia',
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
  /** The − and + planks either side of the count. */
  button: { w: atDensity(22), h: atDensity(20) },
  /** The foot row, centred: Tudo, then Enviar, the main one, as wide as the plank picture goes (critic r1). */
  allButton: { w: atDensity(36), h: atDensity(20) },
  sendButton: { w: atDensity(52), h: atDensity(20) },
  buttonGap: atDensity(4),
  /** Between the count row and the foot row. */
  rowGap: atDensity(5),
  /** Above the Bolsa's tabs: the paper never covers the slots (critic r1). */
  aboveBag: atDensity(4),
  /** A plank that cannot do more (one less than 1, one more than the stack) shows this faint. */
  spentAlpha: 0.45,
  /** The friends list's Presentear when no gift is left today. */
  noneLeftAlpha: 0.45,
  /** The "5/5" beside it sits this far up from the button's foot. */
  spentInset: atDensity(2),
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
