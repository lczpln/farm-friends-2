/**
 * A small RGBA picture for the benches and mock-ups: read and write PNG (pngjs), paste with alpha, scale by whole
 * pixels, fill an iso tile. Only what the tools need; the art itself is drawn by asset-atelier.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

export type Rgba = readonly [number, number, number, number]

const CHANNELS = 4
const OPAQUE = 255

export class RgbaImage {
  readonly data: Uint8Array

  constructor(
    readonly width: number,
    readonly height: number,
    data?: Uint8Array,
  ) {
    this.data = data ?? new Uint8Array(width * height * CHANNELS)
  }

  static filled(width: number, height: number, color: Rgba): RgbaImage {
    const im = new RgbaImage(width, height)
    for (let i = 0; i < im.data.length; i += CHANNELS) im.data.set(color, i)
    return im
  }

  static read(path: string): RgbaImage {
    const png = PNG.sync.read(readFileSync(path))
    return new RgbaImage(png.width, png.height, new Uint8Array(png.data))
  }

  /** A picture from atelier's sprites ({ w, h, data }). */
  static of(sprite: { w: number; h: number; data: Uint8Array | Uint8ClampedArray }): RgbaImage {
    return new RgbaImage(sprite.w, sprite.h, new Uint8Array(sprite.data))
  }

  write(path: string, { opaque = false } = {}): void {
    const png = new PNG({ width: this.width, height: this.height })
    png.data = Buffer.from(this.data)
    if (opaque) for (let i = 3; i < png.data.length; i += CHANNELS) png.data[i] = OPAQUE
    writeFileSync(path, PNG.sync.write(png, opaque ? { colorType: 2 } : {}))
  }

  private index(x: number, y: number): number {
    return (y * this.width + x) * CHANNELS
  }

  get(x: number, y: number): Rgba {
    const i = this.index(x, y)
    return [this.data[i]!, this.data[i + 1]!, this.data[i + 2]!, this.data[i + 3]!]
  }

  set(x: number, y: number, color: Rgba): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    this.data.set(color, this.index(x, y))
  }

  /** Another picture laid over this one with its top left at (x, y), blended by its alpha (source over). */
  paste(src: RgbaImage, x: number, y: number): void {
    for (let sy = 0; sy < src.height; sy++) {
      const dy = y + sy
      if (dy < 0 || dy >= this.height) continue
      for (let sx = 0; sx < src.width; sx++) {
        const dx = x + sx
        if (dx < 0 || dx >= this.width) continue
        const s = src.index(sx, sy)
        const a = src.data[s + 3]! / OPAQUE
        if (!a) continue
        const d = this.index(dx, dy)
        const da = this.data[d + 3]! / OPAQUE
        const outA = a + da * (1 - a)
        for (let c = 0; c < 3; c++) {
          const v = (src.data[s + c]! * a + this.data[d + c]! * da * (1 - a)) / outA
          this.data[d + c] = Math.round(v)
        }
        this.data[d + 3] = Math.round(outA * OPAQUE)
      }
    }
  }

  crop(x0: number, y0: number, x1: number, y1: number): RgbaImage {
    const out = new RgbaImage(x1 - x0, y1 - y0)
    for (let y = 0; y < out.height; y++) {
      out.data.set(this.data.subarray(this.index(x0, y0 + y), this.index(x1, y0 + y)), out.index(0, y))
    }
    return out
  }

  /** Scaled to a size by nearest neighbour, so pixel art keeps hard edges. */
  resized(width: number, height: number): RgbaImage {
    const out = new RgbaImage(width, height)
    const kx = this.width / width
    const ky = this.height / height
    for (let y = 0; y < height; y++) {
      const sy = Math.floor(ky / 2 + y * ky)
      for (let x = 0; x < width; x++) {
        const s = this.index(Math.floor(kx / 2 + x * kx), sy)
        out.data.set(this.data.subarray(s, s + CHANNELS), out.index(x, y))
      }
    }
    return out
  }

  /**
   * A 2:1 iso tile centred on (cx, cy), `hh` px from its centre to its top, with a two-pixel stepped rim (the rim a
   * 1-px line draws along a 2:1 slope, as the benches drew it before).
   */
  isoTile(cx: number, cy: number, hh: number, fill: Rgba, rim: Rgba): void {
    for (let dy = -hh; dy <= hh; dy++) {
      const j = hh - Math.abs(dy)
      const left = dy < 0 ? -2 * j - 1 : -2 * j
      const right = dy > 0 ? 2 * j + 1 : 2 * j
      for (let dx = left; dx <= right; dx++) {
        const edge = dx <= left + 1 || dx >= right - 1
        this.set(cx + dx, cy + dy, edge ? rim : fill)
      }
    }
  }
}

/** Pictures stacked top to bottom on a background, as wide as the widest. */
export function stackRows(rows: readonly RgbaImage[], background: Rgba): RgbaImage {
  const sheet = RgbaImage.filled(
    Math.max(...rows.map((r) => r.width)),
    rows.reduce((sum, r) => sum + r.height, 0),
    background,
  )
  let y = 0
  for (const row of rows) {
    sheet.paste(row, 0, y)
    y += row.height
  }
  return sheet
}
