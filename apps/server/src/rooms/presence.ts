import { seePlayer, touchPlayer, type PlayerDoc, type PlayerId } from '@ff2/shared'
import type { PlayerNotices } from '../social/PlayerNotices'
import type { GameStore } from '../store/GameStore'

export interface PresenceDeps {
  store: GameStore
  notices: PlayerNotices
  now: () => number
}

/**
 * Rested XP counts only time truly away (#142, Lucas 2026-12-16): the player is "here" while they hold a seat in any
 * room with their farmer awake, and only these three say so. Lying down starts the time away and getting up ends it,
 * the game open or not (Lucas 2026-12-25): both are farm commands. Call before the seat is registered with the notices;
 * the first seat settles the gap.
 */
export function seatOpened(deps: PresenceDeps, playerId: PlayerId): void {
  if (deps.notices.isConnected(playerId)) return
  const doc = awakeDoc(deps, playerId)
  if (!doc) return
  seePlayer(doc.progress, deps.now())
  deps.store.markPlayerDirty(playerId)
}

/** Call now and then while the player holds a seat: a server that dies then takes little of the time played for time away. */
export function seatHeld(deps: PresenceDeps, playerId: PlayerId): void {
  const doc = awakeDoc(deps, playerId)
  if (!doc) return
  touchPlayer(doc.progress, deps.now())
  deps.store.markPlayerDirty(playerId)
}

/** Call after the seat is removed from the notices; the last seat closing starts the offline clock. */
export function seatClosed(deps: PresenceDeps, playerId: PlayerId): void {
  if (!deps.notices.isConnected(playerId)) seatHeld(deps, playerId)
}

/** The player's doc, unless their farmer is asleep. */
function awakeDoc({ store }: PresenceDeps, playerId: PlayerId): PlayerDoc | undefined {
  const doc = store.getPlayer(playerId)
  return doc?.energy.sleep ? undefined : doc
}
