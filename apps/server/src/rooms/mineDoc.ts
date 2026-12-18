import { emptyMineDoc, MINE_DOC_KEY, type MineDoc } from '@ff2/shared'
import type { GameStore } from '../store/GameStore'

/** The mine everyone shares (#183): each floor's passage rock blows, made empty the first time it is needed. */
export function mineDocOf(store: GameStore): MineDoc {
  const stored = store.getWorldDoc<MineDoc>(MINE_DOC_KEY)
  if (stored) return stored
  const fresh = emptyMineDoc()
  store.setWorldDoc(MINE_DOC_KEY, fresh)
  return fresh
}
