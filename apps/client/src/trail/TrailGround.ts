import { vec2, worldToTile, type SkyReading, type TrailStretch } from '@ff2/shared'
import type Phaser from 'phaser'
import { TRAIL_SKY } from '../constants/trail'
import { viewOf } from '../world/viewWindow'
import type { LaidGround } from '../world/GroundLayer'
import { WeatherGround, type GroundWeather } from '../world/WeatherGround'
import { skyAlong } from './skyCrossing'
import type { TrailSkies } from './TrailSkies'

interface Patch {
  ground: WeatherGround
  sky: SkyReading | undefined
  told: TrailSkies['told']
}

/**
 * The puddles and the rime along the trail: it lies under several skies at once, so its ground is cut into patches of
 * TRAIL_SKY.patchTiles, each wet or white by its own. A patch is laid the first time the view comes to it and hidden
 * when the view leaves: a trail with every farm's gate has hundreds of tiles.
 */
export class TrailGround implements GroundWeather {
  private readonly patches = new Map<number, Patch>()
  private first = 0
  private last = -1
  private readonly corner = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly laid: LaidGround,
    private readonly pieces: readonly Phaser.GameObjects.Image[],
    private readonly skies: TrailSkies,
    private readonly stretches: readonly TrailStretch[],
  ) {}

  update(_sky: SkyReading, now: number, minute: number): void {
    const [left, right] = [this.first, this.last]
    this.lookAtView()
    for (let n = left; n <= right; n++) if (n < this.first || n > this.last) this.patches.get(n)?.ground.hide()
    for (let n = this.first; n <= this.last; n++) {
      const { ground, sky } = this.patchAt(n)
      if (sky) ground.update(sky, now, minute)
    }
  }

  puddleAt(u: number, v: number): boolean {
    return this.patches.get(Math.floor(u / TRAIL_SKY.patchTiles))?.ground.puddleAt(u, v) ?? false
  }

  get puddlesShown(): number {
    let shown = 0
    for (const { ground } of this.patches.values()) shown += ground.puddlesShown
    return shown
  }

  /** The patches in view: u grows to the lower right, so from the view's top left corner's to its bottom right one's. */
  private lookAtView(): void {
    const { x, y, width, height } = viewOf(this.scene.cameras.main)
    const lastPatch = Math.ceil(this.laid.ground.width / TRAIL_SKY.patchTiles) - 1
    const patchOf = (worldX: number, worldY: number) => {
      const u = worldToTile(worldX, worldY, this.corner).x
      return Math.max(0, Math.min(lastPatch, Math.floor(u / TRAIL_SKY.patchTiles)))
    }
    this.first = patchOf(x, y)
    this.last = patchOf(x + width, y + height)
  }

  private patchAt(n: number): Patch {
    const { told } = this.skies
    const patch = this.patches.get(n)
    if (patch?.told === told) return patch
    const u0 = n * TRAIL_SKY.patchTiles
    const u1 = Math.min(this.laid.ground.width, u0 + TRAIL_SKY.patchTiles)
    const part = { u0, u1, puddles: TRAIL_SKY.puddlesPerPatch }
    const next = {
      ground: patch?.ground ?? new WeatherGround(this.scene, this.laid, this.pieces, part),
      sky: skyAlong(this.stretches, this.skies.of, (u0 + u1) / 2),
      told,
    }
    this.patches.set(n, next)
    return next
  }
}
