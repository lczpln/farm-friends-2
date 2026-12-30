import type { MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import type { ActionId } from '../constants/interaction'
import type { Interactable } from '../interaction/Interactable'
import type { Interactions } from '../interaction/Interactions'
import type { WalkPlace } from '../world/WorldWalker'

/** One thing to go to and use once, in its turn: the well, or what a visitor takes on a friend's farm. */
export interface Errand {
  /** Names the thing: he is told to go to each only once. */
  readonly key: string
  readonly place: WalkPlace
  /** What he does there, where a map has more than one kind of errand. */
  readonly action?: ActionId
  /** The view stays where the player taps, even when he had nothing else to do. */
  readonly leavesView?: boolean
  /** Once he stands beside it. */
  use(): void
  /** Its picture as it stands now, which its number stands over; undefined when it is gone. */
  picture(): Phaser.GameObjects.Image | undefined
  /** What a tap on it picks out, wherever the finger was (its number); undefined when it is gone. */
  tapped(): Interactable | undefined
  /** Whether it is still there to be used: when not, it leaves the queue at once. */
  stands?(): boolean
  /** Whether what he does there still takes its time (the bar of a theft): what comes next waits for it. */
  isGoingOn?(): boolean
  /** Breaks off what is going on; it is over once `isGoingOn` says so. */
  letGo?(): void
}

/** What names a map piece in the queue. */
export const pieceKey = (pieceId: number): string => `piece:${pieceId}`

/** A map piece to use once. */
export function pieceErrand(interactions: Interactions, piece: MapPiece, use: () => void): Errand {
  return {
    key: pieceKey(piece.id),
    place: piece,
    use,
    picture: () => interactions.imageOf(piece.id),
    tapped: () => interactions.onPiece(piece.id),
  }
}
