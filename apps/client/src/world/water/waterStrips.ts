import { WATER_PICTURE } from '../../constants/water'
import { FilledBlocks } from '../filledBlocks'
import { WATER_MAP, type WaterMap } from './waterMap'

/**
 * Where the water of a map lies, in coarse blocks. A stream crosses the screen as a ribbon, so only about a quarter of
 * what is in view is water: painting it in upright strips leaves most of the land out.
 */
export function waterStripsOf(water: WaterMap): FilledBlocks {
  const { width, height, data } = water
  const strips = new FilledBlocks(water, WATER_PICTURE.block)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * WATER_MAP.bytes + WATER_MAP.shore]) strips.fill(water.x + x, water.y + y, 1, 1)
  return strips
}
