import { vec2, worldToTile, type TrailStretch } from '@ff2/shared'
import type { RainByPlace } from '../world/SkyWatch'
import { skyAlong } from './skyCrossing'
import type { TrailSkies } from './TrailSkies'

/**
 * How hard it rains on each tile along the trail (mm/h): the farmer sees the next stretch's rain falling ahead and
 * walks into it. Worked out once for each word of the server's, then only looked up, by every drop in every frame.
 */
export class TrailRain implements RainByPlace {
  private readonly byTile: Float32Array
  private heaviest = 0
  private told: TrailSkies['told'] | undefined
  private readonly tile = vec2()

  constructor(
    private readonly skies: TrailSkies,
    private readonly stretches: readonly TrailStretch[],
    lengthTiles: number,
  ) {
    this.byTile = new Float32Array(lengthTiles)
  }

  get heaviestMm(): number {
    this.hear()
    return this.heaviest
  }

  mmAt(x: number, y: number): number {
    this.hear()
    const u = Math.floor(worldToTile(x, y, this.tile).x)
    return this.byTile[Math.max(0, Math.min(this.byTile.length - 1, u))] ?? 0
  }

  private hear(): void {
    if (this.told === this.skies.told) return
    this.told = this.skies.told
    this.heaviest = 0
    for (let u = 0; u < this.byTile.length; u++) {
      const rainMm = skyAlong(this.stretches, this.skies.of, u + 0.5)?.rainMm ?? 0
      this.byTile[u] = rainMm
      this.heaviest = Math.max(this.heaviest, rainMm)
    }
  }
}
