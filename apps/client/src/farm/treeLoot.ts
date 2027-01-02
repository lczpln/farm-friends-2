import { isRipeFruitTree, WILD_REACH_TILES } from '@ff2/shared'
import { ACTION } from '../constants/interaction'
import type { Interactions } from '../interaction/Interactions'
import type { FarmWilds } from './FarmWilds'
import type { Loot } from './TheftErrands'

export interface TreeLootParts {
  wilds: Pick<FarmWilds, 'stageNow' | 'pieceOnScreen'>
  interactions: Pick<Interactions, 'onPiece' | 'imageOf'>
}

/** The ripe fruit a visitor may take off a friend's tree; undefined for anything else, and for a tree with none. */
export function treeLoot({ wilds, interactions }: TreeLootParts, pieceId: number | undefined): Loot | undefined {
  const piece = pieceId === undefined ? undefined : wilds.pieceOnScreen(pieceId)
  const target = pieceId === undefined ? undefined : interactions.onPiece(pieceId)
  if (pieceId === undefined || !piece || !target) return undefined
  const isReady = () => {
    const frame = wilds.stageNow(pieceId)
    return frame !== null && isRipeFruitTree(frame)
  }
  if (!isReady()) return undefined
  return {
    key: `tree:${pieceId}`,
    request: { tree: pieceId },
    place: { position: piece.position, footprint: piece.footprint, reach: WILD_REACH_TILES },
    isReady,
    picture: () => interactions.imageOf(pieceId),
    tapped: () => ({
      ...(interactions.onPiece(pieceId) ?? target),
      actions: [ACTION.walk, ACTION.steal],
    }),
  }
}
