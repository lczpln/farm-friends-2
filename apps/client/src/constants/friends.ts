import { atDensity, type FriendRefusal } from '@ff2/shared'
import { FRIENDS_SHEET_ART } from './entryArt'

/**
 * Friends (#165, Lucas 2026-12-16): the menu's Amigos row with a red count of waiting requests, a red dot breathing on
 * the Nível medal, and the friends sheet the menu slides to. Sizes from FRIENDS_SHEET_ART (density 1).
 */

/** The red of a friend request: the dot on the medal and the count on the menu's row. */
const REQUEST_RED = { fill: 0xd8453a, light: 0xff9a7c, rim: 0x5a1410 } as const

/** The dot on the Nível medal's rim while a request waits (upper right, like the Bolsa's green pip). */
export const FRIEND_PIP = {
  key: 'amigos-pip',
  /** Big enough to read at a glance and lap over the medal's rim (critic: 4 px read as a speck). */
  size: atDensity(9),
  rimWidth: atDensity(1),
  colours: REQUEST_RED,
  bounce: { scale: 1.5, ms: 160 },
  /** It breathes gently while it waits (Lucas: "o pontinho pulsando de leve"). */
  breathe: { scale: 1.2, ms: 650 },
  offsetX: atDensity(10),
  offsetY: -atDensity(10),
} as const

/** The count on the menu's Amigos row: a red disc wide enough for the counting font's digit. */
export const FRIEND_COUNT_PIP = {
  key: 'amigos-contador',
  size: atDensity(10),
  colours: REQUEST_RED,
  bounce: { scale: 1.6, ms: 180 },
  breathe: { scale: 1.12, ms: 650 },
} as const

export const FRIENDS_SHEET = {
  border: atDensity(FRIENDS_SHEET_ART.border),
  padding: atDensity(FRIENDS_SHEET_ART.padding),
  top: atDensity(FRIENDS_SHEET_ART.top),
  topGap: atDensity(FRIENDS_SHEET_ART.topGap),
  fieldHeight: atDensity(FRIENDS_SHEET_ART.field.h),
  askGap: atDensity(FRIENDS_SHEET_ART.askGap),
  askHeight: atDensity(FRIENDS_SHEET_ART.askButton.h),
  listGap: atDensity(FRIENDS_SHEET_ART.listGap),
  /** A person's line; a section's heading is shorter. */
  line: atDensity(FRIENDS_SHEET_ART.line),
  heading: atDensity(12),
  /** An empty list: a faded heart over the hint, "no friends yet" (critic, #165). */
  empty: { height: atDensity(44), gap: atDensity(2), heartAlpha: 0.35 },
  window: atDensity(FRIENDS_SHEET_ART.line * FRIENDS_SHEET_ART.lines),
  /** Between the title and the back button, an icon and its name, a name and its buttons. */
  gap: atDensity(3),
  /** Faded ink: a sent request waiting, the empty list's hint, a friend's Nível. */
  quietAlpha: 0.6,
  /** The hairline under a heading. */
  rule: { colour: 0xc9b088, width: atDensity(0.5) },
  /** The notice under the sheet ("Pedido enviado"): this far below the frame's foot. */
  noticeBelow: atDensity(4),
} as const

/** The friends sheet's motion: the swap with the menu, and lines that pop in, move and fold away. */
export const FRIENDS_MOTION = {
  /** A line moving to its new place (a request accepted rides down to the friends). */
  moveMs: 320,
  /** A new line springs in; a line going folds flat. */
  popMs: 220,
  foldMs: 160,
  /** An accepted friend's line glows this colour for a moment as it moves. */
  acceptedFlash: 0x4a3a10,
  flashMs: 360,
  /**
   * Hearts sprout from an accepted friend's own heart and rise out of the line (critic: small, so the name stays
   * readable): half-size icons, spread over the upper angles.
   */
  hearts: {
    count: 5,
    scale: 0.5,
    reach: atDensity(12),
    spread: atDensity(3),
    ms: 500,
    fromAngle: 1.35 * Math.PI,
    toAngle: 1.9 * Math.PI,
  },
  /** A drag must move this far before it scrolls the list (shorter is a tap). */
  dragSlop: atDensity(3),
} as const

export const FRIENDS_ICON = {
  friends: 'amigos',
  back: 'seta-esquerda',
  accept: 'confirmar',
  refuse: 'fechar',
  /** A request: a letter, received or sent. */
  request: 'carta',
  friend: 'coracao',
} as const

/** The friends UI's words (pt-BR). */
export const FRIENDS_TEXT = {
  menuRow: 'Amigos',
  title: 'Amigos',
  placeholder: 'Nome do personagem',
  ask: 'Pedir',
  received: 'Pedidos',
  friends: 'Amigos',
  sent: 'Enviados',
  waiting: 'esperando',
  empty: 'Peça pelo nome',
  level: (level: number) => `Nível ${level}`,
  sentTo: (name: string) => `Pedido enviado a ${name}`,
  nowFriends: (name: string) => `${name} agora é seu amigo`,
  alreadyFriends: (name: string) => `Você e ${name} já são amigos`,
  refused: (name: string) => `Pedido de ${name} recusado`,
  /** Notices from the room. */
  wantsFriend: (name: string) => `${name} quer ser seu amigo`,
  acceptedYou: (name: string) => `${name} aceitou seu pedido`,
  /** A friend on the owner's farm (#169). */
  visitorArrived: (name: string) => `${name} está na sua fazenda`,
  visitorLeft: (name: string) => `${name} foi embora`,
  typeName: 'Escreva o nome do personagem',
  refusal: {
    'ninguem-com-esse-nome': 'Ninguém com esse nome',
    'voce-mesmo': 'Esse nome é o seu',
    'sem-pedido': 'Esse pedido não está mais aqui',
    'sem-personagem': 'Crie seu personagem antes',
  } satisfies Record<FriendRefusal, string>,
  offline: 'Sem conexão',
} as const
