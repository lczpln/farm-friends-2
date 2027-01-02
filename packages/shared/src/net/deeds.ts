import type { AreaCell } from '../farming/workArea'
import type { ReactionId } from '../constants/reactions'
import { vec2, type Vec2 } from '../iso/vector'

/** From a cell's corner to its middle, in tiles. */
const CELL_MIDDLE = 0.5

/**
 * What a player does, as whoever is on the same map sees it (Lucas 2026-12-26: everything shows to everyone, on maps
 * made later too). Every room tells it with `MapRoom.showDeed`; every map's `RemoteFarmers` plays it.
 */

/** Blows on what grows or lies on the ground. */
export const WILD_DEED = {
  /** The axe on a tree, a stump or a storm's trunk. */
  chop: 'chop',
  /** The pickaxe on a rock. */
  mine: 'mine',
  /** The sickle through weeds. */
  cut: 'cut',
  /** Twigs and wild fruit picked up by hand. */
  gather: 'gather',
} as const
export type WildDeedAction = (typeof WILD_DEED)[keyof typeof WILD_DEED]

/** Work on cells of the ground. */
export const CELL_DEED = {
  till: 'till',
  water: 'water',
  plant: 'plant',
  harvest: 'harvest',
  plantTree: 'plantTree',
  /** Good luck powder thrown on a friend's plant (#359). */
  wishLuck: 'wishLuck',
} as const
export type CellDeedAction = (typeof CELL_DEED)[keyof typeof CELL_DEED]

/** What is done at a thing of the map: a well, an animal, a machine. */
export const THING_DEED = {
  /** The can filled at the well. */
  refill: 'refill',
  feed: 'feed',
  milk: 'milk',
  takeEgg: 'takeEgg',
  /** Grain ground at the mill. */
  grind: 'grind',
  /** Something put in a machine of `PROCESSORS` (milk in the press), and what it made taken out. */
  fillMachine: 'fillMachine',
  emptyMachine: 'emptyMachine',
  /** Corn put in the monjolo. */
  sowNursery: 'sowNursery',
  takeSapling: 'takeSapling',
  millCorn: 'millCorn',
  takeFlour: 'takeFlour',
  /** A recipe's ingredient goes into the oven and a dish comes out. */
  bake: 'bake',
  takeBatch: 'takeBatch',
  /** Materials laid on the workbench, and the machine made of them taken off it. */
  craftMachine: 'craftMachine',
  takeMachine: 'takeMachine',
  /** Something stored in the chest or taken out of it. */
  useChest: 'useChest',
  /** Coins in the chapel's box. */
  donate: 'donate',
  /** A crystal of the mine's wall rung by a tap, from wherever they stand. */
  ringCrystal: 'ringCrystal',
  /** Lying on the clinic's stretcher for a session of acupuncture. */
  acupuncture: 'acupuncture',
} as const
export type ThingDeedAction = (typeof THING_DEED)[keyof typeof THING_DEED]

/** What is done with the body alone, where they stand. */
export const BODY_DEED = {
  /** The whistle that brings their horse (#888). */
  whistle: 'whistle',
  /** A dish eaten, turned to whoever is watching. */
  eat: 'eat',
  /** A sticker shown over them. */
  react: 'react',
} as const
export type BodyDeedAction = (typeof BODY_DEED)[keyof typeof BODY_DEED]

export const DEED = { ...WILD_DEED, ...CELL_DEED, ...THING_DEED, ...BODY_DEED } as const
export type DeedAction = (typeof DEED)[keyof typeof DEED]

interface DoneAt {
  /** What it was done to (tiles): they turn to it. */
  at: Vec2
}

export interface WildDeed extends DoneAt {
  action: WildDeedAction
  /** The thing, by the id the map knows it by. */
  pieceId: number
  /** It came down or broke. */
  isLast: boolean
  /** The frame the blow struck and the one that stands now (null for clear ground), where the map cannot tell. */
  stage?: string
  standing?: string | null
}

export interface CellDeed extends DoneAt {
  action: CellDeedAction
  /** The cells it worked, the middle one first. */
  cells: readonly AreaCell[]
  /** The wild thing that stands there from now on (a tree's seed). */
  pieceId?: number
  /** The crop that comes out of the ground. */
  itemId?: string
}

export interface ThingDeed extends DoneAt {
  action: ThingDeedAction
  /** The piece, or an animal's place in its building. */
  pieceId: number
  /** What is seen going into it or coming out. */
  itemId?: string
}

/** `at`: where they turn to. */
export interface BodyDeed extends DoneAt {
  action: BodyDeedAction
  pieceId?: undefined
  /** What they eat. */
  itemId?: string
  /** The sticker they show. */
  reaction?: ReactionId
}

/** One thing done. How much it gave is the doer's own to know. */
export type Deed = WildDeed | CellDeed | ThingDeed | BodyDeed
export type DeedOf<Action extends DeedAction> = Action extends WildDeedAction
  ? WildDeed
  : Action extends CellDeedAction
    ? CellDeed
    : Action extends ThingDeedAction
      ? ThingDeed
      : BodyDeed

/** Work on these cells: they turn to the middle one. */
export function cellDeed(
  action: CellDeedAction,
  cells: readonly [AreaCell, ...AreaCell[]],
  pieceId?: number,
): CellDeed {
  const [{ u, v }] = cells
  return { action, at: vec2(u + CELL_MIDDLE, v + CELL_MIDDLE), cells, ...(pieceId !== undefined && { pieceId }) }
}

/** Who did it, by their seat. */
export interface DoneBy {
  sessionId: string
}
/** server -> everyone else in the same area (`FARM_MSG.deed`), before the room's state shows what it left. */
export type DeedNotice = Deed &
  DoneBy & {
    /** They only set about it (`FARM_MSG.setsAbout`): the same deed is told again once it is done, or never. */
    isBeginning?: true
  }
