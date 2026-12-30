import { luckWords } from '@ff2/shared'
import type { PlayerStore } from '../state/PlayerStore'

/**
 * Good luck powder thrown while the owner is inside a building of their farm (#359): told at once, as the dog's bark
 * tells of a theft, once for each friend until Danilo's note is read. The room writes those lines only for an owner
 * who does not see the throw, so out on the farm nothing is told.
 */
export function watchLuckIndoors(store: Pick<PlayerStore, 'doc' | 'watch'>, tell: (text: string) => void): () => void {
  return store.watch(
    (doc) => doc.luck.whileAway.length,
    (friends, before) => {
      const newest = store.doc.luck.whileAway.at(-1)
      if (friends > before && newest) tell(luckWords(newest.name).body)
    },
  )
}
