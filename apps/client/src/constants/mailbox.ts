import { atDensity, UNLOCK, TOOL_LETTERS, type BuildingUnlock, type UnlockId } from '@ff2/shared'
import { FORGE_TEXT } from './forge'
import { toolTierIcon } from './wilds'
import { PAPER_INK } from './ui'

/**
 * The farm mailbox (#289, art #291): its flag is up while a letter is unread and an envelope balloon floats over it,
 * like the thirst drop over a dry crop. Sizes in world px (art px at density 2), times in ms.
 */
export const MAILBOX = {
  /** The piece's frames: flag down (every letter read) and flag up (a letter waits). */
  frames: { flagDown: 'caixa-correio', flagUp: 'caixa-correio_carta' },
  balloon: {
    icon: 'carta-balao',
    gift: 'presente',
    /** Where the balloon's tail ends in its 32 px icon cell (shares of it). */
    tip: { x: 0.5, y: 28 / 32 },
    /** Its tail stands this far over the mailbox's top. */
    gap: atDensity(1),
    /** A gentle bob (#289, my default): up and down once every `bobMs`. */
    bob: atDensity(1),
    bobMs: 1600,
    /** Pops in with a small overshoot when the letters arrive. */
    inMs: 260,
    /** Read: it swells and is gone, and paper specks burst from it like a chosen bubble's. */
    popScale: 1.2,
    popMs: 180,
    /** A dark rim one art px wide around it, so it stands off the house's stone wall (critic, #289 r1). */
    outline: { width: atDensity(1), colour: PAPER_INK },
    /**
     * Drawn this far over the light map, like the action bubbles, so the night never dims it (critic, #289 r1). It is
     * a sign for the player, not a thing in the world.
     */
    overLightMap: 2,
  },
  /** Every `everyMs` the mailbox gives a small hop (#289, my default): squash, stretch, rest. */
  hop: { everyMs: 4000, squashY: 0.9, stretchY: 1.08, squashMs: 90, stretchMs: 110, settleMs: 100 },
} as const

/** Draw order of the letter sheet (added to UI_DEPTH): over the HUD and the bag, under the other-tab sheet. */
export const LETTER_DEPTH = { dim: 50, paper: 51 } as const

/**
 * A letter on the screen (#289): the paper slides up and unfolds (about 350 ms), the sender's head in the round frame
 * at the top left, the text in their words, their name as a signature, the seal with the unlocks' icons at the bottom
 * right. Sizes in art px at density 2.
 */
export const LETTER_LOOK = {
  parcel: {
    /** The one margin of the envelope: head, rows and planks all start and end this far from the paper's edge. */
    margin: atDensity(9),
    y: 50,
    width: 154,
    height: 36,
    edge: 8,
    doubleTapMs: 300,
    staggerMs: 135,
    /** "Retirado" on a row, in the small capitals of its plank. */
    stamp: { padding: { x: 2, y: 1 }, lift: 5, startScale: 1.15, durationMs: 215 },
    rowY: [-65, -22, 28],
    /** From an item's icon cell, and the count in its corner, to its name. */
    nameGap: 6,
    /** A name on two lines stands closer together than two rows do. */
    nameLineSpacing: -5,
    /** The row's plank, lower than a row so two never touch. */
    actionWidth: 64,
    actionHeight: 28,
    controlY: 119,
    pageY: 74,
    pageX: 84,
  },
  ink: PAPER_INK,
  /** The paper's inner margin, and the gaps between its parts. */
  padding: atDensity(12),
  gap: atDensity(4),
  /**
   * The paper's fold (#291 art): a band this tall from the paper's middle down. Text lines keep `clear` off it, so the
   * fold falls between lines (critic, #289 r1).
   */
  fold: { band: atDensity(2), clear: atDensity(2) },
  /** The head's cut inside the frame's ring, and how far below the top of the head its middle sits. */
  headRadius: atDensity(10),
  headFocusBelowHead: atDensity(6),
  /** The frame's middle from the paper's top left. */
  headAt: { x: atDensity(26), y: atDensity(22) },
  /** The seal's middle from the paper's bottom right corner; icons stand in it this far apart. */
  sealFromCorner: { x: atDensity(30), y: atDensity(24) },
  /** Leave room for the signature and keep a list of tool tiers clear of the seal. */
  newsPerPage: 2,
  sealIconStep: atDensity(18),
  /** The signature's right edge is left of the seal by this much. */
  signatureGap: atDensity(4),
  motion: {
    /** It rises this far into place while it unfolds from a flat strip. */
    riseFrom: atDensity(30),
    inMs: 350,
    outMs: 200,
    dimAlpha: 0.35,
  },
  /** "Cartas": rows of kept letters on the same paper, newest first; arrows page through the rest. */
  list: {
    /** Rows per page; the paper fits the rows shown, never fewer than `minRows` (critic, #289 r1). */
    rows: 4,
    switchMs: 150,
    tabScale: 0.9,
    pipMaxWidth: atDensity(15),
    pipRadius: atDensity(4.5),
    stampAngle: -6,
    rowStamp: { readInset: 24, inset: 38, scale: 0.7 },
    readStamp: { greetingY: -14, x: 34, y: 16, scale: 0.77 },
    stampPadding: { x: 5, y: 2 },
    stampColour: 0x905132,
    minRows: 3,
    /** Each row is a light ink band, a tap target, this much shorter than the row so bands never touch. */
    rowShade: { alpha: 0.08, gap: atDensity(2) },
    rowHeight: atDensity(26),
    headRadius: atDensity(8),
    /** The list starts this far under the paper's top (under its title). */
    top: atDensity(36),
    /** An unread row wears a small red dot at its left. */
    unreadDot: { size: atDensity(3), colour: 0xc0473a },
    arrowIcons: { back: 'seta-esquerda', next: 'seta-direita' },
    /** The two lines of a row (sender and date, then the news) sit this far apart around its middle. */
    lineGap: atDensity(2),
  },
} as const

/** The seal icon of each unlock (#291 draws `desbloqueio-<id>`; the fence uses the existing `cerca` icon). */
export const UNLOCK_ICON: Readonly<Record<BuildingUnlock, string>> = {
  [UNLOCK.mina]: 'desbloqueio-mina',
  [UNLOCK.viveiro]: 'viveiro',
  [UNLOCK.monjolo]: 'monjolo',
  [UNLOCK.forno]: 'forno',
  [UNLOCK.ponte]: 'desbloqueio-ponte',
  [UNLOCK.estufa]: 'desbloqueio-estufa',
  [UNLOCK.estufa4]: 'desbloqueio-estufa',
  [UNLOCK.estufa5]: 'desbloqueio-estufa',
  [UNLOCK.estacao]: 'barometro',
  [UNLOCK.pluviometro]: 'pluviometro',
  [UNLOCK.higrometro]: 'higrometro',
  [UNLOCK.bica]: 'desbloqueio-bica',
  [UNLOCK.bica4]: 'desbloqueio-bica',
  [UNLOCK.bicaAll]: 'desbloqueio-bica',
  [UNLOCK.galinheiro]: 'desbloqueio-galinheiro',
  [UNLOCK.galinhas]: 'desbloqueio-galinheiro',
  [UNLOCK.vacas]: 'leite-vaca',
  [UNLOCK.cabras]: 'leite-cabra',
  [UNLOCK.receitaMoedor]: 'moedor',
  [UNLOCK.receitaPrensa]: 'prensa',
  [UNLOCK.galinheiro8]: 'desbloqueio-galinheiro',
  [UNLOCK.galinheiro12]: 'desbloqueio-galinheiro',
  [UNLOCK.silo]: 'desbloqueio-silo',
  [UNLOCK.bancada]: 'desbloqueio-bancada',
  [UNLOCK.celeiro]: 'desbloqueio-celeiro',
  [UNLOCK.celeiro8]: 'desbloqueio-celeiro',
  [UNLOCK.celeiro12]: 'desbloqueio-celeiro',
  [UNLOCK.casinha]: 'casa',
  [UNLOCK.cozinha]: 'desbloqueio-cozinha',
}

export const LETTER_TEXT = {
  order: (name: string, qty: number) => name + ' ×' + qty,
  arrived: 'Sua encomenda chegou!\n',
  claim: 'Retirar',
  noRoom: 'Sem vaga',
  notEnoughRoom: 'Falta espaço',
  claimAll: 'Retirar tudo',
  taken: 'Retirado',
  takenOn: (date: string) => 'Retirado em ' + date,
  pending: (n: number) => (n === 1 ? '1 pendente' : n + ' pendentes'),
  orders: (n: number) => n + ' pedidos',
  full: 'Bolsa cheia',
  greeting: 'Oi, {nome}!',
  greetingNoName: 'Oi!',
  uncle: 'Ô, {sobrinho}!',
  mine: 'A boca da mina lá no Morro tá destrancada pra você. Leva a picareta.',
  forge: 'Aprendi a fazer {lista}.',
  recipes: 'Já vendo {lista}.',
  visitForge: 'Passa na forja de dia que eu te mostro.',
  repair: 'Lembrei d{coisa}. Já dou jeito nela!',
  build: 'Já dá pra mexer com {lista}.',
  visitShop: 'Passa na carpintaria!',
  news: 'Tenho novidade: {lista}.',
  sneeze: 'Atchim!',
  animals: 'Desculpa. Tenho {lista} boas na banca, viu? Passa lá!',
  and: ' e ',
  listTitle: 'Cartas',
  plainLine: 'Uma carta pra você.',
  inbox: 'Caixa de entrada',
  archive: 'Lidas',
  empty: 'Nada novo no correio',
  emptyRead: 'Nada lido ainda',
  failed: 'Não deu pra abrir as cartas',
  gift: (from: string, separator = ' ') => 'Presente de' + separator + from,
  from: (name: string) => 'De ' + name,
  read: 'Lida',
  readStamp: (date: string) => 'Lida em ' + date,
  collected: 'Coletado',
  stamp: (date: string) => 'Coletado em ' + date,
} as const

const UNLOCK_NEWS: Readonly<Record<BuildingUnlock, string>> = {
  [UNLOCK.mina]: 'a entrada da mina',
  [UNLOCK.viveiro]: 'o viveiro',
  [UNLOCK.monjolo]: 'o monjolo',
  [UNLOCK.forno]: 'o forno a lenha',
  [UNLOCK.ponte]: 'a ponte',
  [UNLOCK.estufa]: 'a estufa',
  [UNLOCK.estufa4]: 'a estufa de 4 por 4',
  [UNLOCK.estufa5]: 'a estufa de 5 por 5',
  [UNLOCK.estacao]: 'a estação do tempo',
  [UNLOCK.pluviometro]: 'o pluviômetro da estação do tempo',
  [UNLOCK.higrometro]: 'o higrômetro da estação do tempo',
  [UNLOCK.bica]: 'a bica',
  [UNLOCK.bica4]: 'a bica de 4 fileiras',
  [UNLOCK.bicaAll]: 'a bica pra horta toda',
  [UNLOCK.galinheiro]: 'o galinheiro',
  [UNLOCK.galinhas]: 'galinhas',
  [UNLOCK.vacas]: 'vacas',
  [UNLOCK.cabras]: 'cabras',
  [UNLOCK.receitaMoedor]: 'a receita do moedor',
  [UNLOCK.receitaPrensa]: 'a receita da prensa',
  [UNLOCK.galinheiro8]: 'a ampliação do galinheiro para 8 galinhas',
  [UNLOCK.galinheiro12]: 'a ampliação do galinheiro para 12 galinhas',
  [UNLOCK.silo]: 'o silo',
  [UNLOCK.bancada]: 'a bancada',
  [UNLOCK.celeiro]: 'o celeiro',
  [UNLOCK.celeiro8]: 'a ampliação do celeiro para 8 baias',
  [UNLOCK.celeiro12]: 'a ampliação do celeiro para 12 baias',
  [UNLOCK.casinha]: 'a casinha do cachorro',
  [UNLOCK.cozinha]: 'a cozinha da casa',
}

/** A tool uses the same name and tier icon as in the forge. */
export function unlockDetail(id: UnlockId): { name: string; icon: string } {
  const tool = TOOL_LETTERS.find(({ unlock }) => unlock === id)
  if (tool)
    return { name: FORGE_TEXT.toolAt(tool.tool, tool.tier).toLowerCase(), icon: toolTierIcon(tool.tool, tool.tier) }
  const building = id as BuildingUnlock
  return { name: UNLOCK_NEWS[building], icon: UNLOCK_ICON[building] }
}
