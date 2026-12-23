import { atDensity, type FriendRefusal } from '@ff2/shared'
import { FARMER_HEAD_ABOVE_FOOT } from './character'
import { FRIENDS_SHEET_ART } from './entryArt'
import { LEVEL_PIP } from './ui'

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

/** The gift meter's height, in density-1 art px: the label and the meter beside the gift, and a note under them. */
const FRIENDS_QUOTA = { height: 24, gapAbove: 6 } as const

/**
 * The sheet's paper is painted art of a fixed size, so the gift meter's breathing room comes out of the gaps above it,
 * the friends' lines and the heading (Lucas, 2026-12-23: the label sat too close to Pedir).
 */
const FRIENDS_SPACING = { topGap: 3, askGap: 2, friendLine: 25, heading: 11 } as const

/**
 * The day's gift meter (#645): the wrapped box, the label over a segmented gold-on-wood meter (the energy bar's tones)
 * and the count, then "Volte amanhã" once it is full, and the hairline that closes it off from the list.
 */
export const FRIENDS_QUOTA_LOOK = {
  iconGap: atDensity(3),
  /** From the row's top: the gift's middle, the label's and the note's line tops (their ink sits lower) and the
   * meter's middle. */
  iconMiddle: atDensity(8),
  labelTop: -atDensity(2),
  meterMiddle: atDensity(10),
  noteTop: atDensity(12.5),
  segment: { w: atDensity(8), h: atDensity(4), gap: atDensity(1) },
  slot: { pad: atDensity(1), rim: 0x30140f, wood: 0x5a2e1c },
  countGap: atDensity(3),
} as const

export const FRIENDS_SHEET = {
  border: atDensity(FRIENDS_SHEET_ART.border),
  padding: atDensity(FRIENDS_SHEET_ART.padding),
  top: atDensity(FRIENDS_SHEET_ART.top),
  topGap: atDensity(FRIENDS_SPACING.topGap),
  fieldHeight: atDensity(FRIENDS_SHEET_ART.field.h),
  askGap: atDensity(FRIENDS_SPACING.askGap),
  askHeight: atDensity(FRIENDS_SHEET_ART.askButton.h),
  /** A person's line; a section's heading is shorter. */
  line: atDensity(FRIENDS_SHEET_ART.line),
  /** A friend's line is taller (#166): their head, the name over the farm's name, and the gift button; heads keep
   * room between them (critic r1). */
  friendLine: atDensity(FRIENDS_SPACING.friendLine),
  /** Between the name and the farm's name under it. */
  lineGap: atDensity(1),
  /** Between a friend's head (and its green dot) and the words. */
  headGap: atDensity(5),
  /** A friend's farm is lighter than the name, but still read at a glance on the phone (critic r1). */
  farmAlpha: 0.78,
  heading: atDensity(FRIENDS_SPACING.heading),
  /** An empty list: a faded heart over the hint, "no friends yet" (critic, #165). */
  empty: { height: atDensity(44), gap: atDensity(2), heartAlpha: 0.35 },
  /** The day's gift meter (#645), fixed between Pedir and the list. The list gives up its room: the paper keeps its size. */
  quota: atDensity(FRIENDS_QUOTA.gapAbove + FRIENDS_QUOTA.height),
  quotaGap: atDensity(FRIENDS_QUOTA.gapAbove),
  /** The list window: what is left of the paper, a heading and three friends. */
  window: atDensity(FRIENDS_SPACING.heading + 3 * FRIENDS_SPACING.friendLine),
  /** Between the title and the back button, an icon and its name, a name and its buttons. */
  gap: atDensity(3),
  /** Faded ink: a sent request waiting, the empty list's hint, a friend's Nível. */
  quietAlpha: 0.6,
  /** The hairline under a heading. */
  rule: { colour: 0xc9b088, width: atDensity(0.5) },
  /** The notice under the sheet ("Pedido enviado"): this far below the frame's foot. */
  noticeBelow: atDensity(4),
} as const

/**
 * A friend's head on their line (#166): cut round from their look on the character screen's bigger sheets (the farm's
 * farmer is too small for a face to read there), on a pale disc ringed in the paper's ink so a dark head reads on paper.
 */
export const FRIEND_PORTRAIT = {
  keyPrefix: 'amigo-retrato:',
  backdropKey: 'amigo-retrato-fundo',
  frame: 'retrato-down 0',
  /** The character screen's farmer is twice the farm's. */
  headAboveFoot: FARMER_HEAD_ABOVE_FOOT * 2,
  radius: atDensity(9),
  focusBelowHead: atDensity(3),
  ring: atDensity(1),
  colours: { ring: 0x30140f, backdrop: 0xe8d6ae },
} as const

/** The green dot on a friend's head while they are playing (#166): the Bolsa pip's green, as big as the medal's dot. */
export const FRIEND_ONLINE_PIP = {
  key: 'amigo-online',
  /** Small enough to stay on the head's rim, clear of the words (critic r1). */
  size: atDensity(5),
  rimWidth: atDensity(1),
  colours: { fill: 0x6cc24a, light: 0xb4ec7c, rim: 0x2f5a1a },
  bounce: { scale: 1.5, ms: 160 },
  /** On the head's rim, lower right. */
  offsetX: atDensity(7),
  offsetY: atDensity(7),
} as const

/**
 * A friend's Nível as a small wood medal on their head's rim, lower left (critic r1 on #195): the line's words keep
 * their room for the name and the farm. Wood like the HUD medal, its gold ring as the rim, the number in the count font.
 */
export const FRIEND_LEVEL_PIP = {
  ...LEVEL_PIP,
  offsetX: -atDensity(7),
  offsetY: atDensity(7),
} as const

/** While the sheet is open it asks for the list again this often, so who is online stays true (#166). */
export const FRIENDS_REFRESH_MS = 15_000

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
  /** Friends' lines pop in one after another when the sheet opens (#166: FEEL.popMs, this far apart). */
  popStaggerMs: 40,
} as const

export const FRIENDS_ICON = {
  friends: 'amigos',
  back: 'seta-esquerda',
  accept: 'confirmar',
  refuse: 'fechar',
  /** A request: a letter, received or sent. */
  request: 'carta',
  friend: 'coracao',
  /** Presentear (#195): a wrapped box. */
  gift: 'presente',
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
  visitorWaiting: (name: string) => `${name} chegou no portão`,
  hasVisitor: 'Tem visita na fazenda',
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

/**
 * A visitor's arrival at a friend's farm (#168): the gate gives a squash as it opens (the `destacar` recipe's style) to
 * its sound, and the visitor steps this far in from the entrance, facing in.
 */
export const VISIT_ARRIVAL = {
  gateSquashX: 0.7,
  gateStretchY: 1.12,
  gateMs: 320,
  stepInTiles: 1,
} as const

/** Hanging sign (#255). The midpoint of its two rope loops relative to the gate's foot, in world pixels. */
export const GATE_WORK_SIGN = {
  frame: 'placa-arrumando',
  hingeX: atDensity(4),
  hingeY: -atDensity(13),
  fromDegrees: -8,
  swingMs: 400,
  lift: atDensity(3),
  liftMs: 200,
} as const
