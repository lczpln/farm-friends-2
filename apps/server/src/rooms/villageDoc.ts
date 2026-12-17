import { emptyVillageDoc, VILLAGE_DOC_KEY, type VillageDoc } from '@ff2/shared'
import type { GameStore } from '../store/GameStore'

/** The village everyone shares (#174), made empty the first time it is needed. */
export function villageDocOf(store: GameStore): VillageDoc {
  const stored = store.getWorldDoc<VillageDoc>(VILLAGE_DOC_KEY)
  if (stored) return stored
  const fresh = emptyVillageDoc()
  store.setWorldDoc(VILLAGE_DOC_KEY, fresh)
  return fresh
}
