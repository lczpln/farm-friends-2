import type { Vec2 } from '../iso/vector'

/**
 * What a player does, as whoever is on the same map sees it (Lucas 2026-12-26: everything shows to everyone, on maps
 * made later too). Every room tells it with `MapRoom.showDeed`; every map's `RemoteFarmers` plays it.
 */
export const DEED = {
  /** A blow of the axe on a tree, a stump or a storm's trunk. */
  chop: 'chop',
  /** A blow of the pickaxe on a rock. */
  mine: 'mine',
} as const
export type DeedAction = (typeof DEED)[keyof typeof DEED]

/** One thing done. What it gave is the doer's own to know. */
export interface Deed {
  action: DeedAction
  /** What it was done to (tiles): they turn to it. */
  at: Vec2
  /** The thing, by the id the map knows it by. */
  pieceId: number
  /** It came down or broke. */
  isLast: boolean
  /** The frame the blow struck and the one that stands now (null for clear ground), where the map cannot tell. */
  stage?: string
  standing?: string | null
}

/** server -> everyone else in the same area (`FARM_MSG.deed`), before the room's state shows what it left. */
export interface DeedNotice extends Deed {
  /** Who did it, by their seat. */
  sessionId: string
}
