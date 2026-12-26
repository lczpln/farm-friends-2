import Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { BUBBLE_FEEL } from '../constants/interaction'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'
import { iconFrame } from '../ui/icons'

/** How a balloon looks and moves (world px, ms). */
export interface SignBalloonLook {
  /** The point of the icon it hangs from (its tail's tip), as shares of the icon. */
  tip: { x: number; y: number }
  /** Up and down by `bob` once every `bobMs`. */
  bob: number
  bobMs: number
  inMs: number
  popScale: number
  popMs: number
  outline: { width: number; colour: number }
  /** Over the light map, so the night never dims a sign for the player. */
  overLightMap: number
}

/**
 * A balloon over a thing of the player's own that waits for them: an unread letter (#289), réis at the stall (#765). It
 * pops in, bobs by whole pixels, and bursts into paper specks once seen to.
 */
export class SignBalloon {
  private readonly balloon: Phaser.GameObjects.Container
  private readonly face: Phaser.GameObjects.Image
  private readonly pictures: Phaser.GameObjects.Image[]
  private readonly specks: Phaser.GameObjects.Rectangle[]
  private readonly bob: Phaser.Tweens.Tween
  private up = false
  private hidden = false

  constructor(
    private readonly scene: Phaser.Scene,
    iconId: string,
    private readonly look: SignBalloonLook,
    /** Where its tip rests, in world px. */
    private readonly rest: () => { x: number; y: number },
  ) {
    const depth = LIGHT_MAP_DEPTH + look.overLightMap
    const icon = (x: number, y: number) =>
      scene.add.image(x, y, ICONS_KEY, iconFrame(scene, iconId)).setOrigin(look.tip.x, look.tip.y)
    // The rim: the icon's shape in the outline colour, out on each side, under the icon itself.
    const { width, colour } = look.outline
    const rim = [
      [-width, 0],
      [width, 0],
      [0, -width],
      [0, width],
    ].map(([x = 0, y = 0]) => icon(x, y).setTintMode(Phaser.TintModes.FILL).setTint(colour))
    this.face = icon(0, 0)
    this.pictures = [...rim, this.face]
    this.balloon = scene.add.container(0, 0, this.pictures).setDepth(depth).setVisible(false)
    this.specks = Array.from({ length: BUBBLE_FEEL.specks }, (_, i) =>
      scene.add
        .rectangle(0, 0, BUBBLE_FEEL.speckSize, BUBBLE_FEEL.speckSize, BUBBLE_FEEL.speckColours[i % 3])
        .setDepth(depth)
        .setVisible(false),
    )
    // One beat in whole-pixel steps, like the thirst drop: up for half of it, down for the other half.
    const beat = { t: 0 }
    this.bob = scene.tweens.add({
      targets: beat,
      t: 1,
      duration: look.bobMs / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      paused: true,
      onUpdate: () => this.place(Math.round(beat.t) * look.bob),
    })
  }

  get isUp(): boolean {
    return this.up
  }

  /** Whether a world point is on it, or this near it: a finger is wider than its drawing. */
  isAt(x: number, y: number, padPx: number): boolean {
    if (!this.balloon.visible) return false
    const { left, right, top, bottom } = this.box
    return x >= left - padPx && x <= right + padPx && y >= top - padPx && y <= bottom + padPx
  }

  /** The middle of its picture, in world px. */
  get centre(): { x: number; y: number } {
    const { left, right, top, bottom } = this.box
    return { x: (left + right) / 2, y: (top + bottom) / 2 }
  }

  setIcon(iconId: string): void {
    const frame = iconFrame(this.scene, iconId)
    for (const icon of this.pictures) icon.setFrame(frame, false, false)
  }

  /** Contents ride the same pop and bob as the face. Positions are measured from the tail. */
  addContents(parts: Phaser.GameObjects.GameObject[]): void {
    this.balloon.add(parts)
  }

  /** Out of the way of the bubbles over the same thing. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden
    this.balloon.setVisible(this.up && !hidden)
  }

  raise(animate: boolean): void {
    this.up = true
    this.scene.tweens.killTweensOf(this.balloon)
    this.balloon.setScale(1).setAlpha(1).setVisible(!this.hidden)
    this.place(0)
    if (animate) {
      this.balloon.setScale(0)
      this.scene.tweens.add({ targets: this.balloon, scale: 1, duration: this.look.inMs, ease: 'Back.easeOut' })
    }
    if (this.look.bob > 0) this.bob.resume()
  }

  /** It swells and is gone, and paper specks burst from it. */
  lower(animate: boolean): void {
    this.up = false
    this.bob.pause()
    this.scene.tweens.killTweensOf(this.balloon)
    if (!animate) {
      this.balloon.setVisible(false)
      return
    }
    this.scene.tweens.add({
      targets: this.balloon,
      scale: this.look.popScale,
      alpha: 0,
      duration: this.look.popMs,
      ease: 'Quad.easeOut',
      onComplete: () => this.balloon.setVisible(false),
    })
    this.burst()
  }

  destroy(): void {
    this.bob.remove()
    this.balloon.destroy()
    for (const speck of this.specks) speck.destroy()
  }

  /** Its picture, in world px. */
  get box(): { left: number; top: number; right: number; bottom: number } {
    const { width, height } = this.face
    const left = this.balloon.x - width * this.look.tip.x
    const top = this.balloon.y - height * this.look.tip.y
    return { left, top, right: left + width, bottom: top + height }
  }

  private place(lift: number): void {
    const { x, y } = this.rest()
    this.balloon.setPosition(x, y - lift)
  }

  /** Paper specks fly out of the balloon, like a chosen bubble's. */
  private burst(): void {
    const { x, y } = this.centre
    this.specks.forEach((speck, i) => {
      const angle = (i / this.specks.length) * Math.PI * 2
      const reach = this.face.width / 2 + BUBBLE_FEEL.speckReach
      this.scene.tweens.killTweensOf(speck)
      speck.setPosition(x, y).setAlpha(1).setVisible(true)
      this.scene.tweens.add({
        targets: speck,
        x: Math.round(x + Math.cos(angle) * reach),
        y: Math.round(y + Math.sin(angle) * reach),
        alpha: 0,
        duration: BUBBLE_FEEL.speckMs,
        ease: 'Quad.easeOut',
        onComplete: () => speck.setVisible(false),
      })
    })
  }
}
