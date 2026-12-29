import { atDensity, type FriendRefusal } from '@ff2/shared'
import { FRIENDS_SHEET_ART, friendsListHeight } from './entryArt'
import { LEVEL_PIP, PAPER_INK } from './ui'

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

/**
 * The day's gift meter (#645): the wrapped box, the label over a segmented gold-on-wood meter (the energy bar's tones)
 * and the count.
 */
export const FRIENDS_QUOTA_LOOK = {
  /** From the row's top: the gift's middle, the label's line top and the meter's middle (the label's ink
   * sits below its line top). */
  iconMiddle: atDensity(8),
  labelTop: -atDensity(2),
  meterMiddle: atDensity(10),
  segment: { w: atDensity(8), h: atDensity(4), gap: atDensity(1) },
  slot: { pad: atDensity(1), rim: 0x30140f, wood: 0x5a2e1c },
  countGap: atDensity(3),
  /** The count's digits stand low in their line: lifted to the meter's middle. */
  countLift: atDensity(0.5),
} as const

export const FRIENDS_SHEET = {
  border: atDensity(FRIENDS_SHEET_ART.border),
  padding: atDensity(FRIENDS_SHEET_ART.padding),
  top: atDensity(FRIENDS_SHEET_ART.top),
  topGap: atDensity(FRIENDS_SHEET_ART.topGap),
  fieldHeight: atDensity(FRIENDS_SHEET_ART.field.h),
  askGap: atDensity(FRIENDS_SHEET_ART.askGap),
  askHeight: atDensity(FRIENDS_SHEET_ART.askButton.h),
  /** A person's line; a section's heading is shorter. */
  line: atDensity(FRIENDS_SHEET_ART.line),
  /** A friend's line is taller (#166): their head, the name over the farm's name, and the gift button; heads keep
   * room between them (critic r1). */
  friendLine: atDensity(FRIENDS_SHEET_ART.friendLine),
  /** Between the name and the farm's name under it. */
  lineGap: atDensity(1),
  /** Between a friend's head (and its green dot) and the words. */
  headGap: atDensity(5),
  /** A friend's farm is lighter than the name, but still read at a glance on the phone (critic r1). */
  farmAlpha: 0.78,
  heading: atDensity(FRIENDS_SHEET_ART.heading),
  /** A heading's words stand this much under its middle: nearer the list they name than what is above them. */
  headingDrop: atDensity(1),
  /** An empty list: a faded heart over the hint, "no friends yet" (critic, #165). */
  empty: { height: atDensity(44), gap: atDensity(2), heartAlpha: 0.35 },
  /** The day's gift meter (#645), fixed between Pedir and the list. */
  quota: atDensity(FRIENDS_SHEET_ART.quota.gapAbove + FRIENDS_SHEET_ART.quota.height),
  quotaGap: atDensity(FRIENDS_SHEET_ART.quota.gapAbove),
  /** The list window: the rest of the menu's paper. */
  window: atDensity(friendsListHeight()),
  /** Between the title and the back button, an icon and its name, a name and its buttons. */
  gap: atDensity(3),
  /** Between the gift and unfriend. */
  unfriendGap: atDensity(4),
  /** Pedir while the list is full (a tap still says why). */
  fullAlpha: 0.45,
  /** Faded ink: a sent request waiting, the empty list's hint, a friend's Nível. */
  quietAlpha: 0.6,
  /** The hairline under a heading. */
  rule: { colour: 0xc9b088, width: atDensity(0.5) },
  /** The notice under the sheet ("Pedido enviado"): this far below the frame's foot. */
  noticeBelow: atDensity(4),
} as const

/** The disc on the friends icon that says what a tap does to the friendship: its size and place (icon's lower right). */
const FRIEND_MARK = {
  size: atDensity(9),
  rimWidth: atDensity(0.5),
  bounce: { scale: 1.2, ms: 160 },
  offsetX: atDensity(5.5),
  offsetY: atDensity(4),
} as const

/** Adicionar over a neighbour's gate: a white plus on a green disc, the trash can's pair (Lucas 2026-12-25). */
export const BEFRIEND_MARK = {
  ...FRIEND_MARK,
  key: 'adicionar-amizade',
  colours: { fill: 0x5c9a3a, light: 0xa9d873, rim: 0x234a18 },
  glyph: {
    rows: [
      '....xxxx....',
      '....xxxx....',
      '....xxxx....',
      '....xxxx....',
      'xxxxxxxxxxxx',
      'xxxxxxxxxxxx',
      'xxxxxxxxxxxx',
      'xxxxxxxxxxxx',
      '....xxxx....',
      '....xxxx....',
      '....xxxx....',
      '....xxxx....',
    ],
    colour: 0xffffff,
  },
} as const

/** In the plus' place once asked: a small letter on an amber disc until the neighbour answers (Lucas 2026-12-25). */
export const FRIEND_WAITING_MARK = {
  ...FRIEND_MARK,
  key: 'amizade-esperando',
  colours: { fill: 0xd98a2b, light: 0xffd883, rim: 0x3a1c0a },
  glyph: {
    rows: [
      'xxxxxxxxxxxx',
      'xoxxxxxxxxox',
      'xxoxxxxxxoxx',
      'xxxoxxxxoxxx',
      'xxxxoxxoxxxx',
      'xxxxxooxxxxx',
      'xxxxxxxxxxxx',
      'xxxxxxxxxxxx',
    ],
    colour: 0xffffff,
    lineColour: 0x3a1c0a,
  },
} as const

/** Unfriend on a friend's line: a white trash can on a red disc at the friends icon's lower right (Lucas 2026-12-23). */
export const UNFRIEND_BADGE = {
  pip: {
    ...FRIEND_MARK,
    key: 'desfazer-amizade',
    colours: REQUEST_RED,
    glyph: {
      rows: [
        '...xx...',
        'xxxxxxxx',
        '........',
        '.xxxxxx.',
        '.x.xx.x.',
        '.x.xx.x.',
        '.x.xx.x.',
        '.x.xx.x.',
        '.xxxxxx.',
      ],
      colour: 0xffffff,
    },
  },
  /** The touch reaches this far past the icon, to the middle of the gap and to the paper's edge; it is line-high. */
  touch: { left: atDensity(2), right: atDensity(8) },
} as const

/** The question before a friendship ends, a paper over the sheet. */
export const UNFRIEND_PAPER = {
  width: atDensity(124),
  padding: atDensity(8),
  lineGap: atDensity(1),
  rowGap: atDensity(6),
  ink: PAPER_INK,
  noButton: { w: atDensity(36), h: atDensity(20) },
  yesButton: { w: atDensity(64), h: atDensity(20) },
  buttonGap: atDensity(4),
  dim: { colour: 0x000000, alpha: 0.45 },
  /** Over everything on the sheet, its X included (added to UI_DEPTH). */
  depth: 53,
} as const

/**
 * A friend's head on their line (#166): cut round from the look they walk in, the same head as on their gate's plaque
 * (Lucas 2026-12-23), on a pale disc ringed in the paper's ink so a dark head reads on paper.
 */
export const FRIEND_PORTRAIT = {
  keyPrefix: 'amigo-retrato:',
  backdropKey: 'amigo-retrato-fundo',
  radius: atDensity(9),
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
  /** A knock on the farmhouse door. */
  door: 'casa',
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
  friends: (count: number, most: number) => `Amigos ${count}/${most}`,
  sent: 'Enviados',
  waiting: 'esperando',
  empty: 'Peça pelo nome',
  level: (level: number) => `Nível ${level}`,
  sentTo: (name: string) => `Pedido enviado a ${name}`,
  nowFriends: (name: string) => `${name} agora é seu amigo`,
  waitingFor: (name: string) => `Esperando ${name} responder`,
  alreadyFriends: (name: string) => `Você e ${name} já são amigos`,
  refused: (name: string) => `Pedido de ${name} recusado`,
  /** Notices from the room. */
  wantsFriend: (name: string) => `${name} quer ser seu amigo`,
  acceptedYou: (name: string) => `${name} aceitou seu pedido`,
  /** A friend on the owner's farm (#169). */
  visitorWaiting: (name: string) => `${name} chegou na porteira`,
  hasVisitor: 'Tem visita na fazenda',
  visitorArrived: (name: string) => `${name} está na sua fazenda`,
  /** Heard on any other map (Lucas 2026-12-28); out of the game, the phone says it (`knockWords`). */
  knocks: (name: string) => `${name} está batendo na sua porta`,
  visitorLeft: (name: string) => `${name} foi embora`,
  unfriend: { question: 'Desfazer amizade com', who: (name: string) => `${name}?`, no: 'Não', yes: 'Desfazer' },
  unfriended: (name: string) => `Você desfez a amizade com ${name}`,
  theirListFull: (name: string) => `A lista de ${name} está cheia`,
  typeName: 'Escreva o nome do personagem',
  refusal: {
    'ninguem-com-esse-nome': 'Ninguém com esse nome',
    'voce-mesmo': 'Esse nome é o seu',
    'sem-pedido': 'Esse pedido não está mais aqui',
    'sem-personagem': 'Crie seu personagem antes',
    'lista-de-amigos-cheia': 'Sua lista está cheia',
    'lista-do-outro-cheia': 'A lista dessa pessoa está cheia',
    'nao-sao-amigos': 'Vocês já não são amigos',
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
