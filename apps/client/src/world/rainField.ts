import { vec2, worldToTile } from '@ff2/shared'

/**
 * Where the rain is (#304): every drop keeps its place as a share (0..1) of a box a little larger than the view, and
 * wraps round it. So the rain is as full after any drag, jump or zoom as before it: a drop the view leaves behind on one
 * side is at once the drop that was already falling on the other, and none has to start at the top.
 */

/** A camera's view in world px, by its middle. */
export interface RainView {
  x: number
  y: number
  width: number
  height: number
}

/** What a camera shows now, into `out`. Its own `worldView` is the last drawn frame's: one frame late in a fast drag. */
export function readView(
  out: RainView,
  camera: { scrollX: number; scrollY: number; width: number; height: number; zoom: number },
): RainView {
  out.x = camera.scrollX + camera.width / 2
  out.y = camera.scrollY + camera.height / 2
  out.width = camera.width / camera.zoom
  out.height = camera.height / camera.zoom
  return out
}

/** A share of the box brought back inside it (0..1), from any distance. */
export const wrapShare = (share: number): number => share - Math.floor(share)

/** A box share as a world coordinate: the box is `size` wide around `middle`. */
export const worldAt = (share: number, middle: number, size: number): number => middle + (share - 0.5) * size

const ringPoint = vec2()

/** Whether a flat ring on the ground round (x, y), in world px, lies on laid cells to its very rim. */
export function ringOnGround(
  x: number,
  y: number,
  halfWidth: number,
  halfHeight: number,
  isLaid: (u: number, v: number) => boolean,
): boolean {
  const laidAt = (px: number, py: number) => {
    const { x: u, y: v } = worldToTile(px, py, ringPoint)
    return isLaid(Math.floor(u), Math.floor(v))
  }
  return laidAt(x - halfWidth, y) && laidAt(x + halfWidth, y) && laidAt(x, y - halfHeight) && laidAt(x, y + halfHeight)
}
