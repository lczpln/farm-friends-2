import type Phaser from 'phaser'
import { UPDATING } from '../constants/net'
import type { MapLoading } from '../ui/MapLoading'
import { VoiceChat } from '../voice/VoiceChat'
import { JoinRoomError } from './joinRoom'

/** HTTP status the server answers when this page was built for another protocol version. */
export const UPGRADE_REQUIRED = 426

/** True when the server refused the seat because this page is older (or newer) than it. */
export function isOutdatedClient(error: unknown): boolean {
  return error instanceof JoinRoomError && error.status === UPGRADE_REQUIRED
}

/**
 * If `error` says this page is out of date, shows "Atualizando..." on the loading sign and reloads after a moment
 * (a phone that kept the old JS open across a deploy). Returns true when it did, so the caller stops there.
 */
export function reloadIfJoinRequiresEntry(error: unknown, scene: Phaser.Scene, loading: MapLoading): boolean {
  VoiceChat.of(scene.game)?.cancelTravel()
  // An expired login cannot recover by retrying the same join. Entry rechecks the cookie
  // and restores the login assets released on the farm.
  if (error instanceof JoinRoomError && error.status === 401) {
    window.location.reload()
    return true
  }
  if (!isOutdatedClient(error)) return false
  loading.updating()
  scene.time.delayedCall(UPDATING.reloadAfterMs, () => window.location.reload())
  return true
}
