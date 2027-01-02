import type { MoonPhase } from '@ff2/shared'
import type Phaser from 'phaser'
import { Butterflies, isFlower } from './Butterflies'
import { ChimneySmoke } from './ChimneySmoke'
import { FallingLeaves, type ShakenLook } from './FallingLeaves'
import { Fireflies } from './Fireflies'
import { SunDust } from './SunDust'

/** The hour as WorldLighting last saw it. */
export interface AmbientHour {
  minute: number
  /** How far the night lights are up (0 by day, 1 at full night). */
  lights: number
  /** How strongly windows and lamps shine (0..1): `lights`, or a dark storm's by day. What is lit asks this, not `lights`. */
  lamps: number
  /** How far a storm is over the place (0 none, 1 all the way). */
  storm: number
  /** How much of a full moon's light reaches the ground (0..1, moonlightOf) and the moon's phase. */
  moonlight: number
  moonPhase: MoonPhase
}

/**
 * The air's small life (beauty pass step 3): leaves now and then from the broadleaf trees in view, warm dust in the
 * golden hours, fireflies round the bushes and over the stream's bank at night, butterflies over the flowers by day,
 * smoke from the chimneys. Looks only, from the client's own dice; a few pooled sprites, nothing made after the start.
 */
export class AmbientLife {
  private readonly leaves: FallingLeaves
  private readonly fireflies: Fireflies
  private readonly dust: SunDust
  private readonly smoke: ChimneySmoke
  private readonly butterflies: Butterflies
  private wind = 0

  /**
   * `bank`: world points over the stream's sunlit bank (WaterLife.bank), where fireflies gather. `livedIn`: whether
   * someone keeps the hearths going (nobody does on the abandoned farm of the farm-creation talk).
   */
  constructor(
    scene: Phaser.Scene,
    pieces: readonly Phaser.GameObjects.Image[],
    { bank = [], livedIn = true }: { bank?: readonly { x: number; y: number }[]; livedIn?: boolean } = {},
  ) {
    this.leaves = new FallingLeaves(scene, pieces)
    this.fireflies = new Fireflies(scene, pieces, bank)
    this.dust = new SunDust(scene, pieces)
    this.smoke = new ChimneySmoke(scene, livedIn ? pieces : [])
    this.butterflies = new Butterflies(scene, pieces.filter(isFlower))
  }

  /** Leaves fall `leafRate` times as often as in calm air (#304); smoke leans with `kmh` (negative: to the left). */
  setWind(leafRate: number, kmh: number): void {
    this.leaves.wind = leafRate
    this.wind = kmh
  }

  /** Crops flower and go: butterflies ask for the ones standing when they look for their next flower. */
  setBlooms(blooms: () => readonly Phaser.GameObjects.Image[]): void {
    this.butterflies.blooms = blooms
  }

  /** How open the air is (clearAirOf, #304): sun motes and fireflies dim under fog and cloud, butterflies hide. */
  setClearAir(share: number): void {
    this.dust.clearAir = share
    this.fireflies.clearAir = share
    this.butterflies.clearAir = share
  }

  /** The share of the fireflies out in the rain (firefliesOutIn). */
  setFirefliesOut(share: number): void {
    this.fireflies.outShare = share
  }

  /** A blow on a trunk shakes a few leaves loose from its crown, and so does picking its fruit. */
  shakeLoose(tree: Phaser.GameObjects.Image, look?: ShakenLook): void {
    this.leaves.shakeLoose(tree, look)
  }

  /** Once a frame, after the light. */
  update(hour: AmbientHour, deltaMs: number): void {
    this.leaves.update()
    this.smoke.update(this.wind, hour.storm)
    this.butterflies.update(hour.minute, deltaMs)
    this.fireflies.update(hour.lights, deltaMs)
    this.dust.update(hour.minute)
  }
}
