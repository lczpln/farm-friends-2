import { tileToWorld, vec2, worldToTile, type CollisionGrid } from '@ff2/shared'

export const FAR_ZOOM = 0.67
export const clampZoom = (zoom: number) => Math.max(FAR_ZOOM, Math.min(1, zoom))

/** Translation needed to keep the pixel under a moving pinch or wheel pivot fixed in the world. */
export function pivotShift(from: number, to: number, centre: number, oldZoom: number, zoom: number) {
  return (to - centre) / zoom - (from - centre) / oldZoom
}

/** Keep the focus on the isometric island. Its banks may be visible even when standing at the edge. */
export function clampFocus(x: number, y: number, grid: CollisionGrid) {
  const tile = worldToTile(x, y, vec2())
  return tileToWorld(
    Math.max(0, Math.min(tile.x, grid.mapWidthTiles)),
    Math.max(0, Math.min(tile.y, grid.mapHeightTiles)),
    tile,
  )
}
