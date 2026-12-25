import { seePlayer, touchPlayer, type PlayerId } from '@ff2/shared'
import type { PlayerNotices } from '../social/PlayerNotices'
import type { GameStore } from '../store/GameStore'

export interface PresenceDeps {
  store: GameStore
  notices: PlayerNotices
  now: () => number
}

/**
 * Rested XP counts only time truly offline (#142, Lucas 2026-12-16): the player is "here" while they hold a seat in
 * any room, and only these three say so. Call before the seat is registered with the notices; the first seat settles the
 * offline gap.
 */
export function seatOpened(deps: PresenceDeps, playerId: PlayerId): void {
  if (deps.notices.isConnected(playerId)) return
  const doc = deps.store.getPlayer(playerId)
  if (!doc) return
  seePlayer(doc.progress, deps.now())
  deps.store.markPlayerDirty(playerId)
}

/** Call now and then while the player holds a seat: a server that dies then takes little of the time played for time away. */
export function seatHeld(deps: PresenceDeps, playerId: PlayerId): void {
  const doc = deps.store.getPlayer(playerId)
  if (!doc) return
  touchPlayer(doc.progress, deps.now())
  deps.store.markPlayerDirty(playerId)
}

/** Call after the seat is removed from the notices; the last seat closing starts the offline clock. */
export function seatClosed(deps: PresenceDeps, playerId: PlayerId): void {
  if (!deps.notices.isConnected(playerId)) seatHeld(deps, playerId)
}
