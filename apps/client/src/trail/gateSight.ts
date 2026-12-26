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

interface Point {
  x: number
  y: number
}

interface View {
  left: number
  right: number
  top: number
  bottom: number
}

/** Room a gate and its bubbles need inside the view (screen px), and what the HUD covers at its top. */
export interface GateRoom {
  side: number
  aboveAnchor: number
  hudBottom: number
}

/**
 * Whether a gate and the bubbles over it fit in the view as it is. A plaque held at the screen's edge may belong to a
 * gate still out of it. `foot` is the gate's middle on the ground, `anchor` where its bubbles open.
 */
export function gateFitsView(foot: Point, anchor: Point, view: View, zoom: number, room: GateRoom): boolean {
  const { side, aboveAnchor, hudBottom } = room
  return insetInView(foot, view, zoom) >= side && (anchor.y - view.top) * zoom >= hudBottom + aboveAnchor
}

/** How far a world point is inside the view's closest edge, in screen px at the camera's zoom. */
export function insetInView(point: Point, view: View, zoom: number): number {
  return Math.min(point.x - view.left, view.right - point.x, point.y - view.top, view.bottom - point.y) * zoom
}

/**
 * The order the plaques take their places in: the nearest gate's first, so a neighbour's plaque held at the screen's
 * edge never pushes it up under the HUD, where it would fold. The others keep their order.
 */
export function* nearestFirst<T>(tags: readonly T[], nearest: T | undefined): Generator<T> {
  if (nearest !== undefined) yield nearest
  for (const tag of tags) if (tag !== nearest) yield tag
}
