import { describe, expect, it } from 'vitest'
import { WATER_PICTURE } from '../../constants/water'
import type { Area } from './mirrorPieces'
import { isWaterAt, TILE_PX, waterMapOf } from './waterMap'
import { waterStripsOf } from './waterStrips'

const WIDTH = WATER_PICTURE.block.width * 5
const HEIGHT = 300
const MAP_X = -100
const MAP_Y = 40
/** Two arms 20 px tall that fall a px for every two across, as streams do on the iso ground, and dry up at the end. */
const isStream = (x: number, y: number) =>
  x < WATER_PICTURE.block.width * 4 && [0, 110].some((top) => y >= top + x / 2 && y < top + x / 2 + 20)
const px = Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) =>
  isStream(i % WIDTH, Math.floor(i / WIDTH)) ? TILE_PX.water : TILE_PX.land,
)
const water = waterMapOf(MAP_X, MAP_Y, WIDTH, HEIGHT, px)
const strips = waterStripsOf(water)
const sizeOf = ({ width, height }: Area) => width * height
const has = ({ x, y, width, height }: Area, atX: number, atY: number) =>
  atX >= x && atX < x + width && atY >= y && atY < y + height

describe('waterStripsOf', () => {
  it.each([
    { name: 'the whole map', area: { x: MAP_X, y: MAP_Y, width: WIDTH, height: HEIGHT } },
    { name: 'a view that cuts the stream', area: { x: MAP_X + 33, y: MAP_Y + 21, width: 170, height: 145 } },
  ])('holds every px of water of $name once, and nothing outside it', ({ area }) => {
    const parts = strips.within(area)
    for (let y = area.y; y < area.y + area.height; y++)
      for (let x = area.x; x < area.x + area.width; x++)
        if (isWaterAt(water, x, y)) expect(parts.filter((part) => has(part, x, y))).toHaveLength(1)
    for (const part of parts) {
      expect(has(area, part.x, part.y)).toBe(true)
      expect(has(area, part.x + part.width - 1, part.y + part.height - 1)).toBe(true)
    }
  })

  it('leaves out most of the land beside the stream and between its arms', () => {
    const area = { x: MAP_X, y: MAP_Y, width: WIDTH, height: HEIGHT }
    const painted = strips.within(area).reduce((sum, part) => sum + sizeOf(part), 0)
    expect(painted).toBeLessThan(sizeOf(area) * 0.4)
  })
})
