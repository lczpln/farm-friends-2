import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { buildPackPlan, choosePackedColumns, repackPng, type GroundInfoFile } from './pack-ground-tileset'

describe('pack-ground-tileset', () => {
  it('caps columns so packed width stays within 2048 px', () => {
    expect(choosePackedColumns(1184, 64)).toBe(32)
    expect(choosePackedColumns(10, 64)).toBe(10)
  })

  it('repacks sparse tile slots densely while preserving every tile pixel', () => {
    const info: GroundInfoFile = {
      tileArt: [2, 2],
      columns: 4,
      rows: 2,
      tiles: [
        { index: 0, col: 0, row: 0 },
        { index: 1, col: 3, row: 0 },
        { index: 2, col: 1, row: 1 },
      ],
    }
    const source = new PNG({ width: 8, height: 4 })
    source.data.fill(0)
    const paintTile = (col: number, row: number, r: number) => {
      for (let y = 0; y < 2; y++) {
        for (let x = 0; x < 2; x++) {
          const offset = ((row * 2 + y) * source.width + (col * 2 + x)) * 4
          source.data[offset] = r
          source.data[offset + 3] = 255
        }
      }
    }
    paintTile(0, 0, 10)
    paintTile(3, 0, 20)
    paintTile(1, 1, 30)

    const plan = buildPackPlan(info, 2)
    expect(plan.columns).toBe(2)
    expect(plan.rows).toBe(2)
    expect(plan.idMap.get(0)).toBe(0)
    expect(plan.idMap.get(3)).toBe(1)
    expect(plan.idMap.get(5)).toBe(2)

    const packed = repackPng(source, info, plan)
    expect(packed.width).toBe(4)
    expect(packed.height).toBe(4)
    // Tile 0 at (0,0) -> r=10; Tile 1 at (2,0) -> r=20; Tile 2 at (0,2) -> r=30
    expect(packed.data[0]).toBe(10)
    expect(packed.data[2 * 4]).toBe(20)
    expect(packed.data[2 * packed.width * 4]).toBe(30)
  })
})
