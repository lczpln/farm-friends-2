import { WATER_PICTURE } from '../../constants/water'
import { sharedArea } from '../viewWindow'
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

/** The part of the view with water in it, `margin` px wider all round; undefined when the view shows none. */
export function waterInView(view: Area, water: Area, margin = 0): Area | undefined {
  if (!sharedArea(view, water)) return undefined
  const { x, y, width, height } = view
  return sharedArea({ x: x - margin, y: y - margin, width: width + margin * 2, height: height + margin * 2 }, water)
}

function spanOf(from: number, size: number, start: number, length: number): { from: number; size: number } {
  const { marginPx, sizeStepPx } = WATER_PICTURE
  const wanted = Math.min(length, Math.ceil((size + marginPx * 2) / sizeStepPx) * sizeStepPx)
  const centred = Math.floor(from + (size - wanted) / 2)
  return { from: Math.max(start, Math.min(start + length - wanted, centred)), size: wanted }
}
