import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { packCharacterSheet, packCharacterSheetGroup, type AsepriteHashSheet } from './pack-character-sheets'

function makePng(width: number, height: number): PNG {
  const png = new PNG({ width, height })
  png.data.fill(0)
  return png
}

function setPixel(png: PNG, x: number, y: number, r: number, g: number, b: number, a = 255): void {
  const i = (y * png.width + x) * 4
  png.data[i] = r
  png.data[i + 1] = g
  png.data[i + 2] = b
  png.data[i + 3] = a
}

function getPixel(png: PNG, x: number, y: number): [number, number, number, number] {
  const i = (y * png.width + x) * 4
  return [png.data[i]!, png.data[i + 1]!, png.data[i + 2]!, png.data[i + 3]!]
}

describe('packCharacterSheet', () => {
  it('trims transparent margins, packs frames densely, preserves metadata and reconstructs every pixel', () => {
    // 3 frames of 40x30 side by side (120x30): frame 0 has a 4x5 block, frame 1 is empty, frame 2 has a 3x2 block.
    const src = makePng(120, 30)
    setPixel(src, 10, 8, 200, 10, 20)
    setPixel(src, 13, 12, 50, 150, 250)
    setPixel(src, 80 + 5, 4, 10, 220, 30)
    setPixel(src, 80 + 7, 5, 90, 80, 70)

    const sheet: AsepriteHashSheet = {
      frames: {
        'idle-down 0': {
          frame: { x: 0, y: 0, w: 40, h: 30 },
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: 40, h: 30 },
          sourceSize: { w: 40, h: 30 },
          duration: 200,
        },
        'idle-down 1': {
          frame: { x: 40, y: 0, w: 40, h: 30 },
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: 40, h: 30 },
          sourceSize: { w: 40, h: 30 },
          duration: 200,
        },
        'walk-down 0': {
          frame: { x: 80, y: 0, w: 40, h: 30 },
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: 40, h: 30 },
          sourceSize: { w: 40, h: 30 },
          duration: 120,
        },
      },
      meta: {
        size: { w: 120, h: 30 },
        frameTags: [
          { name: 'idle-down', from: 0, to: 1 },
          { name: 'walk-down', from: 2, to: 2 },
        ],
        points: [{ frame: 2, name: 'regador.bico', x: 7, y: 5, front: true }],
      },
    }

    const packed = packCharacterSheet(src, sheet)
    expect(packed.after.width * packed.after.height).toBeLessThan(120 * 30)
    expect(Object.keys(packed.sheet.frames)).toEqual(['idle-down 0', 'idle-down 1', 'walk-down 0'])
    expect(packed.sheet.meta.frameTags).toEqual(sheet.meta.frameTags)
    expect(packed.sheet.meta.points).toEqual(sheet.meta.points)

    // Reconstruct frame 0 and frame 2 from the packed sheet and verify pixels match.
    const f0 = packed.sheet.frames['idle-down 0']!
    expect(f0.trimmed).toBe(true)
    expect(f0.spriteSourceSize).toEqual({ x: 10, y: 8, w: 4, h: 5 })
    expect(f0.sourceSize).toEqual({ w: 40, h: 30 })
    expect(getPixel(packed.png, f0.frame.x, f0.frame.y)).toEqual([200, 10, 20, 255])
    expect(getPixel(packed.png, f0.frame.x + 3, f0.frame.y + 4)).toEqual([50, 150, 250, 255])

    const f1 = packed.sheet.frames['idle-down 1']!
    expect(f1.spriteSourceSize).toEqual({ x: 0, y: 0, w: 0, h: 0 })
    expect(getPixel(packed.png, f1.frame.x, f1.frame.y)).toEqual([0, 0, 0, 0])

    const f2 = packed.sheet.frames['walk-down 0']!
    expect(f2.spriteSourceSize).toEqual({ x: 5, y: 4, w: 3, h: 2 })
    expect(getPixel(packed.png, f2.frame.x, f2.frame.y)).toEqual([10, 220, 30, 255])
    expect(getPixel(packed.png, f2.frame.x + 2, f2.frame.y + 1)).toEqual([90, 80, 70, 255])

    // Packing an already-packed sheet is idempotent.
    const repacked = packCharacterSheet(packed.png, packed.sheet)
    expect(repacked.sheet).toEqual(packed.sheet)
    expect(Buffer.compare(repacked.png.data, packed.png.data)).toBe(0)
  })

  it('packs multiple PNGs sharing one atlas using the union bounding box per frame', () => {
    const a = makePng(20, 20)
    const b = makePng(20, 20)
    setPixel(a, 4, 5, 100, 10, 10)
    setPixel(b, 8, 9, 10, 100, 10)

    const sheet: AsepriteHashSheet = {
      frames: {
        'idle-down 0': {
          frame: { x: 0, y: 0, w: 20, h: 20 },
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: 20, h: 20 },
          sourceSize: { w: 20, h: 20 },
          duration: 150,
        },
      },
      meta: { size: { w: 20, h: 20 }, frameTags: [{ name: 'idle-down', from: 0, to: 0 }] },
    }

    const packed = packCharacterSheetGroup([a, b], [sheet])
    const f = packed.sheets[0]!.frames['idle-down 0']!
    expect(f.spriteSourceSize).toEqual({ x: 4, y: 5, w: 5, h: 5 })
    expect(getPixel(packed.pngs[0]!, f.frame.x, f.frame.y)).toEqual([100, 10, 10, 255])
    expect(getPixel(packed.pngs[1]!, f.frame.x + 4, f.frame.y + 4)).toEqual([10, 100, 10, 255])
  })

  it('keeps where each of two characters wears a garment that is the same picture on both', () => {
    const hat = makePng(6, 6)
    setPixel(hat, 2, 3, 7, 0, 0)
    const wornAt = (x: number, y: number, sourceSize: { w: number; h: number }): AsepriteHashSheet => ({
      frames: {
        'idle-down 0': {
          frame: { x: 0, y: 0, w: 6, h: 6 },
          trimmed: true,
          spriteSourceSize: { x, y, w: 6, h: 6 },
          sourceSize,
          duration: 150,
        },
      },
      meta: { size: { w: 6, h: 6 }, frameTags: [{ name: 'idle-down', from: 0, to: 0 }] },
    })

    const { sheets } = packCharacterSheetGroup(
      [hat],
      [wornAt(20, 4, { w: 90, h: 80 }), wornAt(24, 9, { w: 96, h: 84 })],
    )

    expect(sheets.map(({ frames }) => frames['idle-down 0'])).toMatchObject([
      { spriteSourceSize: { x: 22, y: 7, w: 1, h: 1 }, sourceSize: { w: 90, h: 80 } },
      { spriteSourceSize: { x: 26, y: 12, w: 1, h: 1 }, sourceSize: { w: 96, h: 84 } },
    ])
  })
})
