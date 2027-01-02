import type { SkyReading, TrailStretch, WeatherGauges } from '@ff2/shared'
import { TRAIL_SKY_STEP as STEP_TILES } from '@ff2/shared'
import type { DrawnSky } from '../world/SkyWatch'
import { weatherKindOf, type SkyShade } from '../world/weatherLook'
import { shadeAlong, skyAlong, stormAwayAt } from './skyCrossing'
import type { TrailSkies } from './TrailSkies'

/**
 * The sky over a point that moves along the trail (Lucas 2026-12-24): its stretch's own, changing little by little into
 * the next one's as the point nears it (skyCrossing).
 */
export class TrailSky implements DrawnSky {
  reading: SkyReading | undefined
  shade: SkyShade | undefined
  stormAway: number | undefined
  private step = Number.NaN
  private told: TrailSkies['told'] | undefined

  constructor(
    private readonly skies: TrailSkies,
    private readonly stretches: readonly TrailStretch[],
  ) {}

  /** Once a frame, with how far along the trail the point is (u, in tiles). */
  follow(u: number): void {
    const step = Math.round(u / STEP_TILES)
    if (step === this.step && this.told === this.skies.told) return
    this.step = step
    this.told = this.skies.told
    this.reading = skyAlong(this.stretches, this.skies.of, step * STEP_TILES)
    this.shade = shadeAlong(this.stretches, this.skies.of, step * STEP_TILES)
    this.stormAway = stormAwayAt(this.stretches, this.isStormy, step * STEP_TILES)
  }

  /** What the instruments on the player's own farm read (HudSky). */
  get gauges(): WeatherGauges | undefined {
    return this.skies.gauges
  }

  get debugMinute(): number | undefined {
    return this.skies.debug?.minute
  }

  get isDebug(): boolean {
    return this.skies.debug !== undefined
  }

  private readonly isStormy = (biome: TrailStretch['biome']): boolean => {
    const sky = this.skies.of(biome)
    return sky !== undefined && weatherKindOf(sky) === 'tempestade'
  }
}
