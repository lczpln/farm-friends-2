import type Phaser from 'phaser'
import { DEED_SIGNING, WAX_COLOURS } from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { buzz, prefersReducedMotion } from '../../ui/kit/feel'

/**
 * The wax that closes the deed (#710; Lucas 2026-12-24: it must feel stamped): the melted wax drops on the paper, a
 * hand stamp rises, slams on it and comes off, leaving the seal. Lives inside the sheet's container.
 */
export class WaxSeal {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sheet: Phaser.GameObjects.Container,
    private readonly x: number,
    private readonly y: number,
  ) {}

  /** `sound` goes off with the blow, `then` once the stamp has left the sheet. */
  press(sound: () => void, then: () => void): void {
    if (prefersReducedMotion()) this.fadeIn(sound, then)
    else this.pourWax((wax) => this.slam(wax, sound, then))
  }

  private fadeIn(sound: () => void, then: () => void): void {
    sound()
    const seal = this.add(ENTRY_SCENE.waxSeal).setAlpha(0)
    this.scene.tweens.add({ targets: seal, alpha: 1, duration: DEED_SIGNING.seal.fadeMs, onComplete: then })
  }

  private pourWax(then: (wax: Phaser.GameObjects.Image) => void): void {
    const { fromScale, ms, restMs } = DEED_SIGNING.seal.wax
    const wax = this.add(ENTRY_SCENE.meltedWax).setScale(fromScale)
    this.scene.tweens.add({
      targets: wax,
      scale: 1,
      duration: ms,
      ease: 'Back.easeOut',
      completeDelay: restMs,
      onComplete: () => then(wax),
    })
  }

  private slam(wax: Phaser.GameObjects.Image, sound: () => void, then: () => void): void {
    const { footY, landBelow, from, scale, angle, windUp, slamMs } = DEED_SIGNING.seal.stamp
    const stamp = this.add(ENTRY_SCENE.waxStamp)
      .setOrigin(0.5, footY)
      .setPosition(this.x + from.x, this.y + from.y)
      .setAngle(angle)
      .setScale(scale)
      .setAlpha(0)
    this.scene.tweens.add({ targets: stamp, alpha: 1, duration: windUp.fadeMs })
    this.scene.tweens.chain({
      targets: stamp,
      tweens: [
        { y: this.y + from.y - windUp.y, duration: windUp.ms, ease: 'Quad.easeOut' },
        { x: this.x, y: this.y + landBelow, scale: 1, angle: 0, duration: slamMs, ease: 'Cubic.easeIn' },
      ],
      onComplete: () => {
        wax.destroy()
        this.blow(stamp, sound)
        this.liftOff(stamp, then)
      },
    })
  }

  /** The hit: the seal is under the stamp, the wax spatters, the stamp squashes and the whole sheet gives. */
  private blow(stamp: Phaser.GameObjects.Image, sound: () => void): void {
    const { squash, jolt, buzzMs } = DEED_SIGNING.seal.blow
    sound()
    buzz(buzzMs)
    this.spatter()
    this.add(ENTRY_SCENE.waxSeal)
    this.sheet.bringToTop(stamp)
    this.scene.tweens.add({
      targets: stamp,
      scaleX: squash.x,
      scaleY: squash.y,
      duration: squash.ms,
      yoyo: true,
      ease: 'Quad.easeOut',
    })
    const home = { x: this.sheet.x, y: this.sheet.y }
    const swing = { t: 0 }
    this.scene.tweens.add({
      targets: swing,
      t: 1,
      duration: jolt.ms,
      // Down first and rattling sideways, fading out, in whole px so the pixel art stays on its grid. Only the sheet
      // moves: a screen scene's backdrop ends at the screen's edge, and shaking the camera would uncover it.
      onUpdate: () => {
        const sway = (halfSwings: number, px: number) =>
          Math.round(Math.sin(swing.t * Math.PI * halfSwings) * px * (1 - swing.t))
        this.sheet.setPosition(home.x + sway(jolt.sideSwings, jolt.sidePx), home.y + sway(jolt.halfSwings, jolt.px))
      },
      onComplete: () => this.sheet.setPosition(home.x, home.y),
    })
  }

  private liftOff(stamp: Phaser.GameObjects.Image, then: () => void): void {
    const { pressedMs, to, angle, ms } = DEED_SIGNING.seal.lift
    this.scene.tweens.add({
      targets: stamp,
      x: this.x + to.x,
      y: this.y + to.y,
      angle,
      alpha: { value: 0, ease: 'Expo.easeIn' },
      delay: pressedMs,
      duration: ms,
      ease: 'Quad.easeIn',
      onComplete: () => {
        stamp.destroy()
        then()
      },
    })
  }

  /** Drops of wax thrown out all round, flattened like the sheet's slope; they dry on the paper and fade. */
  private spatter(): void {
    const { drops, from, reach, flat, size, flyMs, fadeAfterMs, fadeMs } = DEED_SIGNING.seal.spatter
    for (let i = 0; i < drops; i++) {
      const angle = ((i + Math.random() * 0.7) / drops) * Math.PI * 2
      const far = from + reach * (0.35 + Math.random() * 0.65)
      const side = size[i % size.length]!
      const [cos, sin] = [Math.cos(angle), Math.sin(angle) * flat]
      const drop = this.scene.add
        .rectangle(this.x + cos * from, this.y + sin * from, side, side, WAX_COLOURS[i % WAX_COLOURS.length])
        .setOrigin(0)
      this.sheet.add(drop)
      this.scene.tweens.add({
        targets: drop,
        x: Math.round(this.x + cos * far),
        y: Math.round(this.y + sin * far),
        duration: flyMs,
        ease: 'Cubic.easeOut',
      })
      this.scene.tweens.add({
        targets: drop,
        alpha: 0,
        delay: fadeAfterMs,
        duration: fadeMs,
        onComplete: () => drop.destroy(),
      })
    }
  }

  private add(texture: string): Phaser.GameObjects.Image {
    const image = this.scene.add.image(this.x, this.y, texture)
    this.sheet.add(image)
    return image
  }
}
