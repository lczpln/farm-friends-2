import Phaser from 'phaser'
import { ATMOSPHERE_TEXTURE, BLOOM_LOOK } from '../constants/atmosphere'
import { DEPTH } from '../constants/depth'
import { FORGE_FEEL, SMELT_FEEL } from '../constants/forge'

/**
 * One hammer beat at Dona Cida's forge (#170), on the forja piece itself: the piece hops, sparks fly off the anvil and
 * the fire flares. It sells "forging" while her figure has no hammer cycle.
 */
export class ForgeBeat {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly forge: Phaser.GameObjects.Image,
  ) {}

  play(): void {
    this.hop()
    this.sparks()
    this.flare()
  }

  /** Ore goes into the fire (#173): the fire flares longer, with a few sparks and no hop (nothing is hammered yet). */
  melt(): void {
    this.sparks()
    this.flare(SMELT_FEEL.flareMs)
  }

  /** The fire's spot in the world (where smelted ore flies). */
  fireAt(): { x: number; y: number } {
    return this.at(FORGE_FEEL.fire)
  }

  private at(offset: { x: number; y: number }): { x: number; y: number } {
    const x = this.forge.flipX ? -offset.x : offset.x
    return { x: this.forge.x + x, y: this.forge.y + offset.y }
  }

  private hop(): void {
    const { hop, hopMs } = FORGE_FEEL
    const home = this.forge.y
    this.scene.tweens.add({
      targets: this.forge,
      y: home - hop,
      duration: hopMs / 2,
      yoyo: true,
      onComplete: () => this.forge.setY(home),
    })
  }

  private sparks(): void {
    const { sparks, spark } = FORGE_FEEL
    const anvil = this.at(FORGE_FEEL.anvil)
    for (let i = 0; i < sparks; i++) {
      const colour = spark.colours[i % spark.colours.length]!
      const dot = this.scene.add
        .rectangle(anvil.x, anvil.y, spark.width, spark.length, colour)
        .setDepth(DEPTH.names - 1)
        .setBlendMode(Phaser.BlendModes.ADD)
      const dx = Phaser.Math.Between(-spark.spread, spark.spread)
      this.scene.tweens.add({
        targets: dot,
        x: Math.round(anvil.x + dx),
        y: { value: anvil.y - spark.rise, ease: 'Quad.easeOut' },
        alpha: 0,
        duration: spark.ms,
        onComplete: () => dot.destroy(),
      })
    }
  }

  /** The fire's own banded bloom (the night halo's picture), flared up and fading: one look with the forge at night. */
  private flare(ms: number = FORGE_FEEL.flare.ms): void {
    const { flare } = FORGE_FEEL
    const fire = this.at(FORGE_FEEL.fire)
    const glow = this.scene.add
      .image(fire.x, fire.y, ATMOSPHERE_TEXTURE.bloom, 'forge')
      .setTint(BLOOM_LOOK.forge.colour)
      .setScale(flare.scale * flare.peak)
      .setAlpha(flare.alpha)
      .setDepth(DEPTH.names - 2)
      .setBlendMode(Phaser.BlendModes.ADD)
    this.scene.tweens.add({ targets: glow, scale: flare.scale, duration: flare.peakMs, ease: 'Quad.easeOut' })
    this.scene.tweens.add({
      targets: glow,
      alpha: 0,
      duration: ms,
      ease: 'Quad.easeIn',
      onComplete: () => glow.destroy(),
    })
  }
}
