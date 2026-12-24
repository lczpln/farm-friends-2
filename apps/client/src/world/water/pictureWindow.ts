import { WATER_PICTURE } from '../../constants/water'
import type { Area } from './mirrorPieces'

/**
 * What the water's picture should cover to show `view`: a little more than the view, inside the water. Its size comes
 * only from the view's size, in steps, so a walk moves the picture but never makes a new one.
 */
export function pictureWindow(view: Area, water: Area): Area {
  const across = spanOf(view.x, view.width, water.x, water.width)
  const down = spanOf(view.y, view.height, water.y, water.height)
  return { x: across.from, y: down.from, width: across.size, height: down.size }
}

/** The part of the view with water in it; undefined when it shows none. */
export function waterInView(view: Area, water: Area): Area | undefined {
  const x = Math.max(view.x, water.x)
  const y = Math.max(view.y, water.y)
  const width = Math.min(view.x + view.width, water.x + water.width) - x
  const height = Math.min(view.y + view.height, water.y + water.height) - y
  return width > 0 && height > 0 ? { x, y, width, height } : undefined
}

function spanOf(from: number, size: number, start: number, length: number): { from: number; size: number } {
  const { marginPx, sizeStepPx } = WATER_PICTURE
  const wanted = Math.min(length, Math.ceil((size + marginPx * 2) / sizeStepPx) * sizeStepPx)
  const centred = Math.floor(from + (size - wanted) / 2)
  return { from: Math.max(start, Math.min(start + length - wanted, centred)), size: wanted }
}
