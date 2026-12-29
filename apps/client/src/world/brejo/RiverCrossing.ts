import type Phaser from 'phaser'
import { elevation, onRiverStones, swamped, BREJO_CROSSING, vec2, type BrejoTide, type Vec2 } from '@ff2/shared'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { DEPTH } from '../../constants/depth'
import { WATER_RINGS, WATER_TONES } from '../../constants/water'
import type { PaintedWater } from '../../world/water/PaintedWater'
import { createPixelReader } from '../../world/water/tilePixels'
import type { WaterRing } from '../../world/water/waterRings'
import { riverGate, screen } from './land'
import { clamp, pose, sprite, type Image } from './MarshAtlas'

const slabs = ['laje', 'laje-2', 'laje-3', 'laje-4'] as const
const foam = ['corredeira', 'corredeira-2', 'corredeira-3', 'corredeira-2'] as const
const depthPx = 15
type Wet = (x: number, y: number) => boolean
interface Strip {
  left: number
  top: number
  width: number
  height: number
}
interface Slab {
  at: Vec2
  levels: { strips: Strip[]; rows: Vec2[] }[]
  sprites: { image: Image; under: Image }[]
  foam: Image
  offset: number
  bottom: number
  wake: number
}
type Pulse = Vec2 & { at: number; reach: number; strength: number }

/** Intersect the Atelier silhouette with the actual painted shore, once. Keep intact rows together. */
function clippedSlab(
  scene: Phaser.Scene,
  wet: Wet,
  read: ReturnType<typeof createPixelReader>,
  name: string,
  p: Vec2,
): Slab {
  const frame = scene.textures.get(PIECES_ATLAS_KEY).get('brejo-' + name)
  const { cutWidth: w, cutHeight: h } = frame
  const pixels = read(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, w, h)
  const x = Math.round(p.x),
    y = Math.round(p.y)
  const ox = Math.round(frame.pivotX * w),
    oy = Math.round(frame.pivotY * h) - 7
  // The painted water hides any part behind grass, at every integer height of the ascent.
  const levels = Array.from({ length: depthPx + 1 }, (_, offset) => {
    const strips: Strip[] = []
    const rows: Vec2[] = []
    function span(left: number, right: number, top: number) {
      const last = strips.at(-1)
      if (last && last.left === left && last.width === right - left && last.top + last.height === top) {
        last.height++
      } else strips.push({ left, top, width: right - left, height: 1 })
    }
    for (let row = 0; row < h; row++) {
      const py = y + offset + row - oy
      let start = 0,
        last = -1
      for (let col = 0; col < w; col++) {
        if (!pixels[(row * w + col) * 4 + 3]) continue
        if (wet(x + col - ox, py)) last = col
        else {
          if (last >= start) span(start, col, row)
          start = col + 1
        }
      }
      if (last >= start) span(start, w, row)
      rows.push(vec2(last < 0 ? x : x + last - ox, py))
    }
    return { strips, rows }
  })
  const piece = (z: number) =>
    sprite(scene, name, vec2(x, y), z + y * 0.0001)
      .setOrigin(ox / w, oy / h)
      .setVisible(false)
  const sprites = Array.from({ length: Math.max(...levels.map((l) => l.strips.length)) }, () => ({
    image: piece(DEPTH.flatPieces),
    under: piece(DEPTH.waterLife).setTint(WATER_TONES.day[6]),
  }))
  return {
    at: vec2(x, y),
    sprites,
    levels,
    offset: -1,
    foam: sprite(scene, foam[0], p, DEPTH.waterOutlines).setVisible(false),
    bottom: -1,
    wake: -Infinity,
  }
}

export class RiverCrossing {
  private readonly near: number
  private readonly far: number
  private readonly stones: Slab[] = []
  private readonly pulses: Pulse[] = []
  private previous: Slab | undefined
  readonly rings: WaterRing[] = []
  constructor(
    scene: Phaser.Scene,
    private readonly water: PaintedWater,
  ) {
    const wet: Wet = (x, y) => water.isWaterAt(x, y)
    const { near, far, count } = BREJO_CROSSING
    const read = createPixelReader()
    this.near = near
    this.far = far
    for (let i = 0; i < count; i++) {
      const at = screen(riverGate.x, near - ((i + 0.5) * (near - far)) / count)
      this.stones.push(clippedSlab(scene, wet, read, slabs[i % slabs.length]!, at))
    }
  }

  exposed(tide: BrejoTide, point: Vec2) {
    return onRiverStones(point.x, point.y) && swamped(tide, point.y, this.near, this.far, this.stones.length)
  }

  private pulse(point: Vec2, time: number, reach: number, strength: number) {
    this.pulses.push({ ...point, at: time, reach, strength })
    if (this.pulses.length > WATER_RINGS.most) this.pulses.shift()
  }
  private expose(stone: Slab, elevation: number, time: number) {
    const offset = Math.round(depthPx * (1 - elevation))
    const { rows, strips } = stone.levels[offset]!
    const h = rows.length
    // The crown breaks the surface a third of the way up. The lower face is still seen through water.
    const bottom = Math.round(h * clamp((elevation - 0.34) / 0.66))
    const opacity = clamp(elevation * 2.3) * 0.62
    if (stone.bottom === bottom && stone.offset === offset && offset !== depthPx) {
      if (bottom < h) for (const { under } of stone.sprites) if (under.visible) under.setAlpha(opacity)
      return
    }
    if (stone.bottom >= 0) {
      for (const level of [1, Math.floor(h * 0.68)]) {
        const wasDry = stone.bottom >= level
        if (wasDry === bottom >= level) continue
        const edge = rows[Math.max(level, 4)]!
        this.pulse(edge, time, 36, 0.94)
        this.pulse(edge, time + 175, 26, 0.61)
        stone.wake = time
      }
    }
    stone.offset = offset
    stone.bottom = bottom
    for (const [i, { image, under }] of stone.sprites.entries()) {
      const strip = strips[i]
      if (!strip) {
        image.setVisible(false)
        under.setVisible(false)
        continue
      }
      const { left, width, top, height } = strip
      const exposed = Math.max(0, Math.min(height, bottom - top))
      image.setVisible(exposed > 0)
      under.setVisible(exposed < height && opacity > 0)
      if (image.visible) image.setY(stone.at.y + offset).setCrop(left, top, width, exposed)
      if (under.visible)
        under
          .setY(stone.at.y + offset)
          .setCrop(left, top + exposed, width, height - exposed)
          .setAlpha(opacity)
    }
  }
  update(time: number, tide: BrejoTide, foot: Vec2) {
    let standing: Slab | undefined
    let closest = 24
    for (const [i, stone] of this.stones.entries()) {
      const dry = elevation(tide, i, this.stones.length)
      this.expose(stone, dry, time)
      const d = Math.hypot(stone.at.x - foot.x, (stone.at.y - foot.y) * 2)
      if (stone.bottom && d < closest) {
        closest = d
        standing = stone
      }
      this.current(stone, i, time, dry)
    }
    if (standing && standing !== this.previous) {
      const edge = standing.levels[standing.offset]!.rows[Math.floor(standing.bottom * 0.69)]!
      this.pulse(edge, time, 30, 1)
      this.pulse(edge, time + 155, 22, 0.63)
      standing.wake = time
    }
    this.previous = standing
    this.rings.length = 0
    for (const pulse of this.pulses) {
      const t = (time - pulse.at) / 980
      if (t < 0 || t >= 1) continue
      this.rings.push({
        x: pulse.x,
        y: pulse.y,
        radius: WATER_RINGS.startPx + pulse.reach * t,
        strength: pulse.strength * (1 - t * t),
      })
    }
  }
  private current(stone: Slab, i: number, time: number, dry: number) {
    const image = stone.foam
    image.setVisible(false)
    if (!stone.bottom) return
    const wake = clamp(1 - (time - stone.wake) / 590)
    const phase = (time / 1800 + i * 0.63) % 1
    const pulse = Math.sin(Math.PI * phase)
    const rows = stone.levels[stone.offset]!.rows
    const row = Math.floor(Math.min(stone.bottom - 1, rows.length * (0.84 - 0.31 * phase)))
    const edge = rows[row]!
    const x = Math.round(edge.x + 3 + 3 * phase),
      y = edge.y + 2
    if (!this.water.isWaterAt(x - 9, y - 3) || !this.water.isWaterAt(x + 9, y + 3)) return
    pose(image, foam[Math.floor(time / 154 + i) % foam.length]!)
      .setPosition(x, y)
      .setVisible(true)
      .setAlpha(clamp(wake * 0.83 + pulse * (0.68 + 0.2 * (1 - dry))))
  }
}
