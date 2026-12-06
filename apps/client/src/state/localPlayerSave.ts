import { upgradePlayerDoc, type PlayerDoc } from '@ff2/shared'
import { LOCAL_SAVE_STORAGE_KEY } from '../constants/save'
import type { KeyValueStore } from '../account/LocalAccountGateway'

/**
 * The offline save (M2): the player doc as JSON in this browser, the same document the server keeps from M3.
 * A stored doc of an older format is upgraded on load; one that cannot be read is reported and left in place.
 */
export function loadLocalPlayer(store: KeyValueStore): PlayerDoc | null {
  const raw = store.getItem(LOCAL_SAVE_STORAGE_KEY)
  if (raw === null) return null
  try {
    return upgradePlayerDoc(JSON.parse(raw))
  } catch (error) {
    console.error('local save unreadable, starting a new farm', error)
    return null
  }
}

export function saveLocalPlayer(store: KeyValueStore, doc: PlayerDoc): void {
  store.setItem(LOCAL_SAVE_STORAGE_KEY, JSON.stringify(doc))
}
