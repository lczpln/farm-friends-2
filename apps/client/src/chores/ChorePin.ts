import type Phaser from 'phaser'
import { CHORE_PIN, CHORE_PIN_FEEL, CHORE_PIN_LOOK } from '../constants/chores'
import { DEPTH } from '../constants/depth'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { LABEL_FONT_KEY } from '../constants/ui'
import type { Box } from '../names/nameBox'
import { prefersReducedMotion, shakeFeel } from '../ui/kit/feel'
import { centreInkOn } from '../ui/textInk'
import { onScreenPixel } from '../world/viewWindow'
import { chorePinPicture } from './chorePinTexture'
import { discBox, pinShape, type PinPose } from './pinPose'

interface Point {
  readonly x: number
  readonly y: number
}

/**
 * One number over a thing the farmer was told to do: a paper disc standing on its beak's tip. It springs up, bounces as
 * it counts down or leans aside, floats while its thing is the next one, and folds away.
 */
export class ChorePin {
  private readonly box: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  private readonly digit: Phaser.GameObjects.BitmapText
  /** Its own size, on top of the one that keeps it even on the screen. */
  private readonly pop = { scale: 1 }
  private isUp = true
  private shake: Phaser.Tweens.Tween | undefined
  private shownNumber = 0
  private shownPose: PinPose = 'up'
  private shownLift = 0
  private shape = pinShape('up', false)

  constructor(private readonly scene: Phaser.Scene) {
    this.paper = scene.add.image(0, 0, chorePinPicture(scene, CHORE_PIN_LOOK.waiting, this.shape).key)
    this.digit = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setTint(BUBBLE_PAPER_COLOURS.outline)
    this.box = scene.add.container(0, 0, [this.paper, this.digit]).setVisible(false)
    if (prefersReducedMotion()) return
    const { inMs, inEase, inOvershoot } = CHORE_PIN_FEEL
    this.pop.scale = 0
    this.isUp = false
    scene.tweens.add({
      targets: this.pop,
      scale: 1,
      duration: inMs,
      ease: inEase,
      easeParams: [inOvershoot],
      onComplete: () => (this.isUp = true),
    })
  }

  /** The number it wears, 1 on the next thing he gets to. */
  get number(): number {
    return this.shownNumber
  }

  get pose(): PinPose {
    return this.shownPose
  }

  /** How far over its thing it stands (world px). */
  get lift(): number {
    return this.shownLift
  }

  /** The middle of its disc (world px); undefined while it shows nowhere. */
  get middle(): Point | undefined {
    if (!this.box.visible) return undefined
    const { x, y, scale } = this.box
    return { x: x + this.shape.middle.x * scale, y: y + this.shape.middle.y * scale }
  }

  /** What it covers (world px); undefined while it shows nowhere. */
  get cover(): Box | undefined {
    if (!this.box.visible) return undefined
    const { x, y, scale } = this.box
    const disc = discBox(this.shape, this.box, scale)
    return { left: Math.min(disc.left, x), right: Math.max(disc.right, x), top: disc.top, bottom: y }
  }

  /** Which of two that overlap is in front: the one lower on the ground. */
  get depth(): number {
    return this.box.depth
  }

  /** How far a finger at a world point misses its disc by (px of the screen), 0 on it; undefined out of its reach. */
  missBy(x: number, y: number): number | undefined {
    const { middle } = this
    if (!middle) return undefined
    const away = Math.hypot(x - middle.x, y - middle.y) / this.box.scale
    return away > CHORE_PIN.tapReach ? undefined : Math.max(0, away - this.shape.radius)
  }

  setNumber(number: number): void {
    if (number === this.shownNumber) return
    const isCountDown = this.shownNumber > 0
    this.shownNumber = number
    this.draw()
    if (isCountDown) this.bounce()
  }

  /** Stands straight up or leaning aside, at the size it has with the camera near or away, `lift` over its thing. */
  stand(pose: PinPose, isAway: boolean, lift: number): void {
    const shape = pinShape(pose, isAway)
    // As the camera goes away the edge it stands on moves a little: only stepping on or off it is a move.
    const moves = pose !== this.shownPose || lift > 0 !== this.shownLift > 0
    this.shownLift = lift
    if (!moves && shape.radius === this.shape.radius) return
    this.shownPose = pose
    this.shape = shape
    this.draw()
    if (moves) this.bounce()
  }

  /** Puts its beak's tip over a point of its thing, on whole px of the screen; its thing out of sight hides it. */
  standAt(tip: Point | undefined, view: Point, zoom: number): void {
    this.box.setVisible(tip !== undefined)
    if (!tip) return
    this.box
      .setPosition(
        onScreenPixel(tip.x, view.x, zoom),
        onScreenPixel(tip.y - this.shownLift, view.y, zoom) - this.floatNow() / zoom,
      )
      .setScale(this.pop.scale / zoom)
      .setDepth(DEPTH.chorePins + tip.y)
  }

  /** One more does not fit in the queue. */
  refuse(): void {
    // A shake cut short leaves paper and number off the middle.
    this.draw()
    if (!prefersReducedMotion()) this.shake = shakeFeel(this.scene, [this.paper, this.digit], CHORE_PIN_FEEL.refuse)
  }

  /** Folds away where it stands and is gone; answers how long that takes (ms). */
  leave(): number {
    this.scene.tweens.killTweensOf(this.pop)
    if (prefersReducedMotion()) {
      this.box.destroy()
      return 0
    }
    const { outMs, outEase } = CHORE_PIN_FEEL
    this.scene.tweens.add({
      targets: this.box,
      scale: 0,
      duration: outMs,
      ease: outEase,
      onComplete: () => this.box.destroy(),
    })
    return outMs
  }

  /** It swells for a moment, as its number or the way it stands changes; one still springing up moves enough. */
  private bounce(): void {
    if (!this.isUp || prefersReducedMotion()) return
    const { countScale, countMs } = CHORE_PIN_FEEL
    this.scene.tweens.killTweensOf(this.pop)
    this.pop.scale = 1
    this.scene.tweens.add({
      targets: this.pop,
      scale: countScale,
      duration: countMs / 2,
      yoyo: true,
      ease: 'Quad.easeOut',
    })
  }

  /** The next one's pin floats over its thing (px of the screen), so the eye finds where he goes from here. */
  private floatNow(): number {
    if (this.shownNumber !== 1 || prefersReducedMotion()) return 0
    const { floatPx, floatMs } = CHORE_PIN_FEEL
    const turn = (this.scene.time.now / floatMs) * Math.PI * 2
    return Math.round(((1 - Math.cos(turn)) / 2) * floatPx)
  }

  /** Its paper as it stands now, and the number in the very middle of the disc. */
  private draw(): void {
    this.shake?.stop()
    this.shake = undefined
    const look = CHORE_PIN_LOOK[this.shownNumber === 1 ? 'next' : 'waiting']
    const { key, tipX, tipY } = chorePinPicture(this.scene, look, this.shape)
    this.paper.setTexture(key).setDisplayOrigin(tipX, tipY).setPosition(0, 0)
    this.digit.setText(this.shownNumber > 0 ? String(this.shownNumber) : '')
    centreInkOn(this.digit, this.shape.middle.x, this.shape.middle.y)
  }
}
