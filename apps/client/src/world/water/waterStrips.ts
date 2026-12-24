import { WATER_PICTURE } from '../../constants/water'
import type { Area } from './mirrorPieces'
import { sharedArea } from './pictureWindow'
import { WATER_MAP, type WaterMap } from './waterMap'

/**
 * Where the water of a map lies, in coarse blocks. A stream crosses the screen as a ribbon, so only about a quarter of
 * what is in view is water: painting it in upright strips leaves most of the land out.
 */
export class WaterStrips {
  private readonly columns: number
  private readonly rows: number
  /** Whether each block has water in it, column by column. */
  private readonly wet: boolean[]

  constructor(private readonly water: WaterMap) {
    const { width, height, data } = water
    const { width: across, height: down } = WATER_PICTURE.block
    this.columns = Math.ceil(width / across)
    this.rows = Math.ceil(height / down)
    this.wet = new Array<boolean>(this.columns * this.rows).fill(false)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (data[(y * width + x) * WATER_MAP.bytes + WATER_MAP.shore])
          this.wet[Math.floor(x / across) * this.rows + Math.floor(y / down)] = true
  }

  /** The parts of `area` with water in them: every run of wet blocks down each column. */
  within(area: Area): Area[] {
    const strips: Area[] = []
    for (let column = 0; column < this.columns; column++)
      for (let row = 0; row < this.rows; row++) {
        const from = row
        while (row < this.rows && this.wet[column * this.rows + row]) row++
        const strip = row > from && sharedArea(area, this.stripOf(column, from, row))
        if (strip) strips.push(strip)
      }
    return strips
  }

  private stripOf(column: number, from: number, to: number): Area {
    const { width, height } = WATER_PICTURE.block
    const { x, y } = this.water
    return { x: x + column * width, y: y + from * height, width, height: (to - from) * height }
  }
}
