import type { GroundSide } from '@ff2/shared'

/** One frame of atelier's map-edge banks (export `tiles/<tileset>_lados.json`). */
export interface GroundBankFrameData {
  terrain: string
  face: GroundSide
  /** The cell's distance from the map's front corner, in cells, mod the banks' period. */
  place: number
  /** The front corner's right face: it carries the corner's shade line. */
  corner: boolean
  x: number
  y: number
  w: number
  h: number
  /** Where the frame's top left sits from the cell's tile top left (art px). */
  offset: [number, number]
}

export interface GroundBanksData {
  period: number
  frames: GroundBankFrameData[]
}

/** A cell on one of the map's two front edges and the bank it shows on that side. */
export interface GroundBankCell {
  u: number
  v: number
  side: GroundSide
  place: number
  corner: boolean
}

/** Inclusive cells of a single projecting row at the map's front left. */
export interface GroundLedge {
  first: number
  last: number
}

/** The texture frame name of a bank frame. */
export const groundBankFrameName = (terrain: string, side: GroundSide, place: number, corner: boolean): string =>
  `${terrain}_${side}_${place}${corner ? '_canto' : ''}`

/**
 * The cells whose lower sides are the map's front edges: every cell of the last row shows its left side, every cell
 * of the last column its right side. Places count from the front corner (the diamond's bottom), as atelier draws them.
 */
export function groundBankCells(width: number, height: number, period: number, ledge?: GroundLedge): GroundBankCell[] {
  const front = height - (ledge ? 2 : 1)
  const cells: GroundBankCell[] = []
  for (let u = 0; u < width; u++) {
    const v = ledge && u >= ledge.first && u <= ledge.last ? front + 1 : front
    cells.push({ u, v, side: 'left', place: (width - 1 - u) % period, corner: false })
  }
  if (ledge) cells.push({ u: ledge.last, v: front + 1, side: 'right', place: 0, corner: true })
  for (let v = 0; v <= front; v++) {
    const distance = front - v
    cells.push({ u: width - 1, v, side: 'right', place: distance % period, corner: distance === 0 })
  }
  return cells
}
