import type { FriendRequestOutcome } from '@ff2/shared'
import type { FriendshipStatus } from '../db/schema/game'

/** The stored link between two players, if any: its status and who asked. */
export interface FriendLink {
  status: FriendshipStatus
  requesterId: string
}

/** What a request from `from` does to the pair's link: write a pending request, accept theirs, or nothing. */
export type FriendRequestStep =
  | { write: 'pending'; outcome: FriendRequestOutcome }
  | { write: 'accept'; outcome: FriendRequestOutcome }
  | { write: null; outcome: FriendRequestOutcome }

/**
 * A request never duplicates (issue #165): asking again keeps the one request, asking someone who already asked you
 * accepts theirs, and friends stay friends.
 */
export function friendRequestStep(link: FriendLink | null, from: string): FriendRequestStep {
  if (!link) return { write: 'pending', outcome: 'enviado' }
  if (link.status === 'accepted') return { write: null, outcome: 'amigos' }
  if (link.requesterId === from) return { write: null, outcome: 'enviado' }
  return { write: 'accept', outcome: 'aceito' }
}

/** A pair is stored once, the smaller id first (the table's check). */
export function orderedPair(one: string, other: string): { playerA: string; playerB: string } {
  return one < other ? { playerA: one, playerB: other } : { playerA: other, playerB: one }
}
