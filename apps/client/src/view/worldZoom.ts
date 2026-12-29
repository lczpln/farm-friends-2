import { tileToWorld, vec2, worldToTile, type CollisionGrid } from '@ff2/shared'

export const FAR_ZOOM = 0.67
export const clampZoom = (zoom: number, far = FAR_ZOOM) => Math.max(far, Math.min(1, zoom))

/** How far the view may back off from a map drawn at `scale`: nobody in a shrunk room gets smaller than outdoors. */
export const farZoomAt = (scale: number) => Math.min(1, FAR_ZOOM / scale)

/** Translation needed to keep the pixel under a moving pinch or wheel pivot fixed in the world. */
export function pivotShift(from: number, to: number, centre: number, oldZoom: number, zoom: number) {
  return (to - centre) / zoom - (from - centre) / oldZoom
}

/**
 * Keep the focus on the isometric island. Its banks may be visible even when standing at the edge. `scale` is the size
 * the map is drawn at: a room shrinks to fit a narrow phone.
 */
export function clampFocus(x: number, y: number, grid: CollisionGrid, scale = 1) {
  const tile = worldToTile(x / scale, y / scale, vec2())
  const focus = tileToWorld(
    Math.max(0, Math.min(tile.x, grid.mapWidthTiles)),
    Math.max(0, Math.min(tile.y, grid.mapHeightTiles)),
    tile,
  )
  return vec2(focus.x * scale, focus.y * scale)
}
