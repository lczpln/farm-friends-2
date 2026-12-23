import { Deferred, type Client, type Room } from '@colyseus/core'
import { markPlayerLeft, seePlayer, type PlayerId } from '@ff2/shared'
import type { PlayerNotices } from '../social/PlayerNotices'
import type { GameStore } from '../store/GameStore'

export interface PresenceDeps {
  store: GameStore
  notices: PlayerNotices
  now: () => number
}

/**
 * Rested XP counts only time truly offline (#142, Lucas 2026-12-16): the player is "here" while they hold a seat in
 * any room. Call before the seat is registered with the notices; the first seat settles the offline gap.
 */
export function seatOpened(deps: PresenceDeps, playerId: PlayerId): void {
  deps.notices.endHeldSeats(playerId)
  if (deps.notices.isConnected(playerId)) return
  const doc = deps.store.getPlayer(playerId)
  if (!doc) return
  seePlayer(doc.progress, deps.now())
  deps.store.markPlayerDirty(playerId)
}

/**
 * Keeps a dropped player's seat for `seconds`, so the client may come back on it; a new seat of theirs in any room ends
 * it at once (`seatOpened`). Returns whether they came back on this seat. Call after the seat stopped its notices: a
 * player already seated elsewhere left this one behind, and it is not kept.
 */
export async function holdSeat(
  deps: PresenceDeps,
  room: Pick<Room, 'allowReconnection'>,
  client: Client,
  playerId: PlayerId,
  seconds: number,
): Promise<boolean> {
  if (deps.notices.isConnected(playerId)) return false
  const reconnection = room.allowReconnection(client, seconds)
  // Colyseus answers a plain rejected promise while the room closes.
  const forget =
    reconnection instanceof Deferred
      ? deps.notices.holdSeat(playerId, () => reconnection.reject(new Error('the player took another seat')))
      : undefined
  try {
    await reconnection
    return true
  } catch {
    return false
  } finally {
    forget?.()
  }
}

/** Call after the seat is removed from the notices; the last seat closing starts the offline clock. */
export function seatClosed(deps: PresenceDeps, playerId: PlayerId): void {
  if (deps.notices.isConnected(playerId)) return
  const doc = deps.store.getPlayer(playerId)
  if (!doc) return
  markPlayerLeft(doc.progress, deps.now())
  deps.store.markPlayerDirty(playerId)
}
