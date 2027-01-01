import type { WorldBounds } from './worldBounds'

/**
 * A map up to this size (world px) is held whole; a longer one, the trail with every farm's gate (#671), only round the
 * view: its ground shadows would not fit in one texture, nor its clouds in a phone's memory.
 */
export const WHOLE_MAP_MAX = { width: 4096, height: 2048 } as const
/** Ground kept ready past the view on every side (world px), so a walk rebuilds it only every few seconds. */
export const VIEW_MARGIN_PX = 512

type Camera = Pick<Phaser.Cameras.Scene2D.Camera, 'scrollX' | 'scrollY' | 'width' | 'height' | 'zoom'>

export function isLongMap({ width, height }: Pick<WorldBounds, 'width' | 'height'>): boolean {
  return width > WHOLE_MAP_MAX.width || height > WHOLE_MAP_MAX.height
}

/** What the camera shows after this frame's scroll (its own `worldView` is a frame late), `margin` px wider all round. */
export function viewOf({ scrollX, scrollY, width, height, zoom }: Camera, margin = 0): WorldBounds {
  const shownWidth = width / zoom + margin * 2
  const shownHeight = height / zoom + margin * 2
  return {
    x: Math.floor(scrollX + (width - shownWidth) / 2),
    y: Math.floor(scrollY + (height - shownHeight) / 2),
    width: Math.ceil(shownWidth),
    height: Math.ceil(shownHeight),
  }
}

/**
 * A world coordinate moved to the nearest whole px of the screen, counted from the view's edge (`from`): what keeps its
 * size on the screen loses no row as the camera glides.
 */
export function onScreenPixel(at: number, from: number, zoom: number): number {
  return from + Math.round((at - from) * zoom) / zoom
}

export function holds(outer: WorldBounds, inner: WorldBounds): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

export function overlaps(one: WorldBounds, other: WorldBounds): boolean {
  return (
    one.x < other.x + other.width &&
    other.x < one.x + one.width &&
    one.y < other.y + other.height &&
    other.y < one.y + one.height
  )
}

/** What two areas share; undefined when they are apart. */
export function sharedArea(one: WorldBounds, other: WorldBounds): WorldBounds | undefined {
  const x = Math.max(one.x, other.x)
  const y = Math.max(one.y, other.y)
  const width = Math.min(one.x + one.width, other.x + other.width) - x
  const height = Math.min(one.y + one.height, other.y + other.height) - y
  return width > 0 && height > 0 ? { x, y, width, height } : undefined
}
