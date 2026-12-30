import { atDensity, GIFT_REFUSAL, type GiftRefusal } from '@ff2/shared'
import { MENU_LAYER } from './hud'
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
  /** The friends sheet's daily meter (#645): item units, to all friends together. */
  quota: 'Itens presenteados hoje',
  quotaCount: (sent: number, most: number) => `${sent}/${most}`,
  /** On the gift paper: how many units may still go today. */
  left: (units: number) => (units === 1 ? 'Resta 1 item hoje' : `Restam ${units} itens hoje`),
  sent: (name: string) => `Presente enviado a ${name}`,
  received: (name: string) => name + ' te mandou um presente',
  waiting: (count: number) =>
    count === 1 ? 'Chegou presente no correio' : 'Chegaram ' + count + ' presentes no correio',
  /** No gifts left today (the friends list's button is faint then). */
  noneLeft: 'Volte amanhã',
  emptyBag: 'Nada para dar',
} as const

/** What the player reads when the server says no. */
export const GIFT_REFUSAL_TEXT: Record<GiftRefusal, string> = {
  [GIFT_REFUSAL.notFriend]: 'Só para amigos',
  [GIFT_REFUSAL.badQty]: 'Quantidade inválida',
  [GIFT_REFUSAL.notInBag]: 'Isso não está mais na Bolsa',
  [GIFT_REFUSAL.dailyLimit]: GIFT_TEXT.noneLeft,
  [GIFT_REFUSAL.decoration]: 'Enfeite não pode ser dado de presente',
  [GIFT_REFUSAL.friendHasRod]: 'Quem vai receber já tem essa vara',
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
  /** Over the Bolsa (added to UI_DEPTH), under the toast. */
  depth: 40,
} as const

/** The gift leaves: the item flies off the top of the screen. */
export const GIFT_FEEL = {
  /** Where it flies to, this far above the screen's top. */
  offTop: atDensity(24),
  flyMs: 520,
  arc: atDensity(28),
  /** Over the friends sheet, which comes back meanwhile (added to UI_DEPTH). */
  depth: MENU_LAYER.closeIcon + 2,
} as const

export const GIFT_OPEN = {
  scale: 3,
  arc: atDensity(26),
  riseMs: 300,
  squashMs: 90,
  bob: atDensity(3),
  bobMs: 620,
  wobble: [4, 7, 10],
  wobbleMs: 120,
  swell: 1.15,
  swellMs: 100,
  itemScale: 2,
  popMs: 260,
  overshoot: 1.3,
  float: atDensity(12),
  countMs: 400,
  holdMs: 700,
  senderY: atDensity(44),
  countY: atDensity(17),
  starY: atDensity(32),
  starGap: atDensity(8),
  nameWidth: atDensity(112),
  starScale: 0.6,
  headGap: atDensity(14),
  shake: atDensity(4),
  shakeMs: 60,
  refusalMs: 580,
  burstRadius: atDensity(44),
  maxCopies: 3,
} as const
