import { materialOf } from './mirrorPieces'
import { DRAWN_ALPHA, isWaterColour } from './tilePixels'
import { MIRRORED_STEP, NO_BANK, TILE_PX, WATER_MAP, waterMapOf, type WaterMap } from './waterMap'

/** Water in the stone bowl is this much bluer than red: the stones' cool shade is not water. */
const BLUER_THAN_STONE = 12

/** The bowl as a water map of its own, read from the fountain's drawing: its water, with its stones mirrored in it. */
export function readBowl(px: Uint8ClampedArray, x: number, y: number, width: number, height: number): WaterMap {
  const kinds = new Uint8Array(width * height)
  for (let i = 0; i < kinds.length; i++) {
    const [r, g, b, a] = [px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!, px[i * 4 + 3]!]
    if (a < DRAWN_ALPHA) continue
    kinds[i] = isWaterColour(r, g, b) && b > r + BLUER_THAN_STONE ? TILE_PX.water : TILE_PX.land
  }
  const map = waterMapOf(x, y, width, height, kinds)
  mirrorStones(map, kinds, px)
  return map
}

/** Every stone turned over at the water's edge right under it: the bowl's px stand straight up. */
function mirrorStones({ width, height, data }: WaterMap, kinds: Uint8Array, px: Uint8ClampedArray): void {
  for (let i = 0; i < kinds.length; i++) {
    const up = data[i * WATER_MAP.bytes + WATER_MAP.bankAbove]!
    if (kinds[i] !== TILE_PX.water || up >= NO_BANK) continue
    const from = i - (2 * up - 1) * width
    if (from < 0 || from >= width * height || kinds[from] !== TILE_PX.land) continue
    data[i * WATER_MAP.bytes + WATER_MAP.mirrored] = materialOf(px[from * 4]!, px[from * 4 + 1]!) * MIRRORED_STEP
  }
}
