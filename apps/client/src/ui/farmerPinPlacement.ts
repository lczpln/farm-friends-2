/** A box on the screen, in screen art px (left/top inclusive, right/bottom exclusive). */
export interface ScreenBox {
  left: number
  top: number
  right: number
  bottom: number
}

/** Where the pin sits on the screen, and the angle (radians, 0 = right, clockwise as y grows down) to the farmer. */
export interface PinSpot {
  x: number
  y: number
  angle: number
}

/** Whether a box lies wholly outside the view (not one pixel of it shows). */
export function isOutside(view: ScreenBox, box: ScreenBox): boolean {
  return box.right <= view.left || box.left >= view.right || box.bottom <= view.top || box.top >= view.bottom
}

/**
 * Where the pin goes, as map apps do: on the ray from the middle of the free area towards the farmer, where it
 * leaves that area, so the pin slides along the edge as the farmer moves around the screen. Writes into `out` (no
 * allocation per frame) and returns it, on whole pixels.
 */
export function pinSpot(free: ScreenBox, targetX: number, targetY: number, out: PinSpot): PinSpot {
  const middleX = (free.left + free.right) / 2
  const middleY = (free.top + free.bottom) / 2
  const dx = targetX - middleX
  const dy = targetY - middleY
  const halfWidth = Math.max(0, (free.right - free.left) / 2)
  const halfHeight = Math.max(0, (free.bottom - free.top) / 2)
  // The ray reaches the area's side first along whichever axis runs out sooner.
  const reachX = dx === 0 ? Infinity : halfWidth / Math.abs(dx)
  const reachY = dy === 0 ? Infinity : halfHeight / Math.abs(dy)
  const reach = Math.min(reachX, reachY, 1)
  out.x = Math.round(middleX + dx * reach)
  out.y = Math.round(middleY + dy * reach)
  out.angle = Math.atan2(dy, dx)
  return out
}

/** Turns an angle to the nearest of `steps` even directions, so a pixel arrow only shows clean turns. */
export function snapAngle(angle: number, steps: number): number {
  const step = (Math.PI * 2) / steps
  return Math.round(angle / step) * step
}
