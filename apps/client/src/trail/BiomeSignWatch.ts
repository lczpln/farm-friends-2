import { BiomeSignGate, trailBiomeAt, type Biome, type GameMap, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { BIOME_SIGN, TRAIL_NAME } from '../constants/trail'
import type { SkyHour } from '../ui/hud/skyIcon'
import { BiomeSign } from './BiomeSign'
import type { TrailSkies } from './TrailSkies'
import { weatherLine } from './weatherLine'

/**
 * Drops the biome sign as the farmer walks into a biome's stretch (#337): `BiomeSignGate` decides (no repeats at a
 * border), the sign drops `BIOME_SIGN.delayMs` after the crossing with the sky over that stretch. The stretch the
 * farmer arrives in shows none: the place sign says where they are.
 */
export class BiomeSignWatch {
  private readonly gate = new BiomeSignGate()
  private readonly sign: BiomeSign
  private pending: Phaser.Time.TimerEvent | undefined
  private current: Biome | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GameMap,
    private readonly skies: TrailSkies,
    /** The hour the world shows now (the sky's icon is the sun's or the moon's). */
    private readonly hour: () => SkyHour,
    play: (sound: string) => void,
  ) {
    this.sign = new BiomeSign(scene, play)
  }

  arrived(): void {
    this.sign.showPlace('trail', TRAIL_NAME)
  }

  /** The biome of the sign hanging now (debug API). */
  get shown(): Biome | undefined {
    return this.sign.shown
  }

  update(farmer: Vec2, now: number): void {
    const biome = trailBiomeAt(this.map, farmer)
    if (!biome || biome === this.current) return
    const arriving = !this.current
    this.current = biome
    if (arriving) {
      this.gate.enter(biome, now)
      return
    }
    this.pending?.remove()
    this.sign.hurryAway()
    this.pending = this.scene.time.delayedCall(BIOME_SIGN.delayMs, () => {
      this.pending = undefined
      // Commit only a crossing that lasted through the delay, measured from the actual boundary.
      if (!this.gate.enter(biome, now)) return
      const sky = this.skies.of(biome)
      this.sign.show(biome, sky ? weatherLine(sky, this.hour()) : undefined)
    })
  }

  destroy(): void {
    this.pending?.remove()
    this.sign.destroy()
  }
}
