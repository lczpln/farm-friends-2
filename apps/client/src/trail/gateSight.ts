import { GATE_TAG } from '../constants/trail'

/** What decides whether a gate's plaque is up: the farmer near it, or the camera on it. */
export interface GateSight {
  /** From the farmer to the gate (tiles); Infinity while the farmer is out of view. */
  farmerTiles: number
  /** From the middle of the view to the gate (tiles). */
  lookTiles: number
  /** How far inside the view the gate's mailbox is (screen px); negative outside it. */
  insetPx: number
}

/** Near the farmer or under the camera; a plaque already up stays a little longer, so it never flickers at the edge. */
export function gateInSight({ farmerTiles, insetPx }: GateSight, shown: boolean): boolean {
  const { showTiles, hideTiles, sight } = GATE_TAG
  return farmerTiles <= (shown ? hideTiles : showTiles) || insetPx >= (shown ? sight.hideInsetPx : sight.showInsetPx)
}

interface View {
  left: number
  right: number
  top: number
  bottom: number
}

/** How far a world point is inside the view's closest edge, in screen px at the camera's zoom. */
export function insetInView(point: { x: number; y: number }, view: View, zoom: number): number {
  return Math.min(point.x - view.left, view.right - point.x, point.y - view.top, view.bottom - point.y) * zoom
}
