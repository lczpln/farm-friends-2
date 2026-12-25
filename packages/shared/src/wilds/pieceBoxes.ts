import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH } from '../constants/world'

/** A piece's picture round its foot, in world px: how far it reaches left, right, up and down. */
export interface PieceBox {
  left: number
  right: number
  up: number
  down: number
}

/**
 * Pictures of the farm's tall pieces (the exported pieces atlas, frame size and pivot; pieceBoxes.test.ts in the client
 * checks them against it). Something growing behind one of them, where its picture covers it, could be neither seen nor
 * tapped (critic 2026-12-16, #147), so nothing grows there. A tree comes in several drawings (the client's TREE_LOOKS):
 * its box holds them all, so the rules need not know which one it wears.
 */
export const COVERING_BOXES: Readonly<Record<string, PieceBox>> = {
  'casa-pedra': { left: 151, right: 159, up: 210, down: 76 },
  poco: { left: 55, right: 72, up: 117, down: 30 },
  'placa-vila': { left: 44, right: 53, up: 81, down: 24 },
  arvore: { left: 86, right: 150, up: 172, down: 53 },
  'arvore_galhos-a': { left: 69, right: 88, up: 160, down: 37 },
  'arvore_galhos-b': { left: 65, right: 89, up: 154, down: 35 },
  'arvore_galhos-c': { left: 83, right: 96, up: 147, down: 27 },
  arvore_larga: { left: 87, right: 95, up: 153, down: 46 },
  arvore_alta: { left: 43, right: 83, up: 196, down: 25 },
  pinheiro: { left: 47, right: 61, up: 175, down: 24 },
  arvore_nova: { left: 43, right: 72, up: 86, down: 25 },
  // The broken repair pieces (#272).
  ponte_ruina: { left: 68, right: 53, up: 62, down: 40 },
  estufa_quebrada: { left: 96, right: 106, up: 100, down: 52 },
  monjolo_quebrada: { left: 62, right: 83, up: 72, down: 34 },
  viveiro_quebrada: { left: 69, right: 71, up: 76, down: 35 },
}

/** Pictures of what grows by itself (same source and check). */
export const GROWING_BOXES: Readonly<Record<string, PieceBox>> = {
  rocha_pequena: { left: 14, right: 16, up: 15, down: 7 },
  rocha_grande: { left: 34, right: 24, up: 44, down: 17 },
  mato: { left: 23, right: 22, up: 42, down: 1 },
  /** Twigs a storm drops (#305). */
  gravetos: { left: 14, right: 14, up: 19, down: 1 },
}

/** A tall piece standing on the farm: its foot (tiles) and its picture. */
export interface Cover {
  u: number
  v: number
  box: PieceBox
}

/** The tall piece standing with this frame at this foot, or null for a frame that covers nothing. */
export function coverOf(frame: string, u: number, v: number): Cover | null {
  const box = COVERING_BOXES[frame]
  return box ? { u, v, box } : null
}

/**
 * Whether a thing with picture `box` standing at foot (u, v) would be hidden behind a cover: drawn before it (its
 * foot further back) and with the two pictures overlapping on the screen.
 */
export function isHiddenBehind(cover: Cover, u: number, v: number, box: PieceBox): boolean {
  // Pieces are drawn by their foot's height on the screen: one further back is drawn first, under the other.
  const dy = (u + v - (cover.u + cover.v)) * TILE_HALF_HEIGHT
  if (dy >= 0) return false
  const dx = (u - v - (cover.u - cover.v)) * TILE_HALF_WIDTH
  const overlapsX = dx - box.left < cover.box.right && dx + box.right > -cover.box.left
  const overlapsY = dy - box.up < cover.box.down && dy + box.down > -cover.box.up
  return overlapsX && overlapsY
}
