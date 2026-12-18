import type Phaser from 'phaser'
import { FallingLeaves } from './FallingLeaves'
import { Fireflies } from './Fireflies'
import { SunDust } from './SunDust'

/** The hour as WorldLighting last saw it. */
export interface AmbientHour {
  minute: number
  /** How far the night lights are up (0 by day, 1 at full night). */
  lights: number
}

/**
 * The air's small life (beauty pass step 3): leaves now and then from the broadleaf trees in view, warm dust in the
 * golden hours, fireflies round the bushes and over the stream's bank at night. Looks only, from the client's own
 * dice; a few pooled sprites, nothing made after the start.
 */
export class AmbientLife {
  private readonly leaves: FallingLeaves
  private readonly fireflies: Fireflies
  private readonly dust: SunDust

  /** `bank`: world points over the stream's sunlit bank (WaterLife.bank), where fireflies gather. */
  constructor(
    scene: Phaser.Scene,
    pieces: readonly Phaser.GameObjects.Image[],
    bank: readonly { x: number; y: number }[] = [],
  ) {
    this.leaves = new FallingLeaves(scene, pieces)
    this.fireflies = new Fireflies(scene, pieces, bank)
    this.dust = new SunDust(scene, pieces)
  }

  /** Leaves fall more often in wind (#304): this many times as often as in calm air. */
  setWind(leafRate: number): void {
    this.leaves.wind = leafRate
  }

  /** How open the air is (clearAirOf, #304): sun motes and fireflies dim under fog and cloud. */
  setClearAir(share: number): void {
    this.dust.clearAir = share
    this.fireflies.clearAir = share
  }

  /** A blow on a trunk shakes a few leaves loose from its crown. */
  shakeLoose(tree: Phaser.GameObjects.Image): void {
    this.leaves.shakeLoose(tree)
  }

  /** Once a frame, after the light. */
  update(hour: AmbientHour): void {
    this.leaves.update()
    this.fireflies.update(hour.lights)
    this.dust.update(hour.minute)
  }
}
