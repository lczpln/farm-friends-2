import { SHOP_BOARD_RADIUS_TILES, PIECE_REACH_TILES, VILLAGE_PIECE } from '../constants/reach'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'

/**
 * The board at Dona Cida's forge door (#171): a `mural` piece like the village's own, told apart by standing by the
 * forge. The village mural elsewhere stays the gossip and order board.
 */
export function forgeBoardOf(map: GameMap): MapPiece | undefined {
  return boardBy(map, VILLAGE_PIECE.forge)
}

export function fishingBoardOf(map: GameMap): MapPiece | undefined {
  return boardBy(map, VILLAGE_PIECE.fishingShop)
}

export function isNearFishingBoard(map: GameMap, farmer: Vec2, slack = 0): boolean {
  const board = fishingBoardOf(map)
  return board !== undefined && distance(board.position, farmer) <= PIECE_REACH_TILES + slack
}

function boardBy(map: GameMap, shop: string): MapPiece | undefined {
  const building = map.pieces.find((piece) => piece.piece === shop)
  if (!building) return undefined
  return map.pieces.find(
    (piece) =>
      piece.piece === VILLAGE_PIECE.board && distance(piece.position, building.position) <= SHOP_BOARD_RADIUS_TILES,
  )
}

/** Whether the farmer stands within reach of the forge's board (plus the server's slack). */
export function isNearForgeBoard(map: GameMap, farmer: Vec2, slack = 0): boolean {
  const board = forgeBoardOf(map)
  return board !== undefined && distance(board.position, farmer) <= PIECE_REACH_TILES + slack
}

function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** The village's own mural (#194): the `mural` away from the shops, where the day's orders hang. */
export function orderBoardOf(map: GameMap): MapPiece | undefined {
  const forgeBoard = forgeBoardOf(map)
  const fishingBoard = fishingBoardOf(map)
  return map.pieces.find(
    (piece) => piece.piece === VILLAGE_PIECE.board && piece !== forgeBoard && piece !== fishingBoard,
  )
}

/** Whether the farmer stands within reach of the village's own mural (plus the server's slack). */
export function isNearOrderBoard(map: GameMap, farmer: Vec2, slack = 0): boolean {
  const board = orderBoardOf(map)
  return board !== undefined && distance(board.position, farmer) <= PIECE_REACH_TILES + slack
}
