import Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'
import { BUBBLE_FEEL } from '../constants/interaction'
import { MAILBOX } from '../constants/mailbox'
import { iconFrame } from '../ui/icons'

/**
 * The mailbox's signs on the farm (#289): its flag is up while a letter is unread, an envelope balloon bobs over it
 * like the thirst drop over a dry crop, and every few seconds the mailbox gives a small hop. Reading the last letter
 * pops the balloon (it swells, is gone, paper specks burst) and the flag drops. Only the owner sees them.
 */
export class MailboxSigns {
  /** The envelope balloon with its dark rim; the container's point is the tail's tip. */
  private readonly balloon: Phaser.GameObjects.Container
  private readonly balloonSize: { width: number; height: number }
  private readonly specks: Phaser.GameObjects.Rectangle[]
  private readonly bob: Phaser.Tweens.Tween
  private hop: Phaser.Time.TimerEvent | undefined
  private selected = false
  private waiting = false
  private gift = false
  private get restY() {
    return Math.round(this.mailbox.y - this.mailbox.displayOriginY - MAILBOX.balloon.gap)
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mailbox: Phaser.GameObjects.Image,
  ) {
    const { balloon } = MAILBOX
    const depth = LIGHT_MAP_DEPTH + balloon.overLightMap
    const icon = (x: number, y: number) =>
      scene.add.image(x, y, ICONS_KEY, iconFrame(scene, balloon.icon)).setOrigin(0.5, balloon.iconBottom)
    // The rim: the icon's shape in the outline colour, one art px out on each side, under the icon itself.
    const rimWidth = balloon.outline.width
    const rim = [
      [-rimWidth, 0],
      [rimWidth, 0],
      [0, -rimWidth],
      [0, rimWidth],
    ].map(([x = 0, y = 0]) => icon(x, y).setTintMode(Phaser.TintModes.FILL).setTint(balloon.outline.colour))
    const face = icon(0, 0)
    this.balloonSize = { width: face.width, height: face.height }
    this.balloon = scene.add
      .container(mailbox.x, 0, [...rim, face])
      .setDepth(depth)
      .setVisible(false)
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
      duration: balloon.bobMs / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      paused: true,
      onUpdate: () => this.balloon.setPosition(this.mailbox.x, this.restY - Math.round(beat.t) * balloon.bob),
    })
  }

  /** Keep the flag raised, but avoid a second envelope or gift behind the action bubbles. */
  setSelected(selected: boolean): void {
    this.selected = selected
    this.balloon.setVisible(this.waiting && !selected)
  }

  /** Whether the flag and the balloon say a letter waits (scripted checks). */
  get showsLetter(): boolean {
    return this.waiting
  }

  /**
   * A letter is unread, or none is. `animate` when it changed while the farm is on screen: the balloon pops in, or
   * pops away; otherwise the signs just stand as they are (entering the farm).
   */
  set(unread: boolean, animate: boolean, gift: boolean): void {
    if (unread === this.waiting && this.gift === gift) return
    this.gift = gift
    if (unread) {
      const frame = iconFrame(this.scene, gift ? MAILBOX.balloon.gift : MAILBOX.balloon.icon)
      for (const icon of this.balloon.list as Phaser.GameObjects.Image[]) icon.setFrame(frame)
    }
    this.waiting = unread
    const { frames } = MAILBOX
    this.mailbox.setFrame(unread ? frames.flagUp : frames.flagDown)
    if (unread) this.raise(animate)
    else this.lower(animate && !this.selected)
  }

  destroy(): void {
    this.hop?.remove()
    this.bob.remove()
    this.balloon.destroy()
    for (const speck of this.specks) speck.destroy()
  }

  private raise(animate: boolean): void {
    const { balloon, hop } = MAILBOX
    this.scene.tweens.killTweensOf(this.balloon)
    this.balloon.setPosition(this.mailbox.x, this.restY).setScale(1).setAlpha(1).setVisible(!this.selected)
    if (animate) {
      this.balloon.setScale(0)
      this.scene.tweens.add({ targets: this.balloon, scale: 1, duration: balloon.inMs, ease: 'Back.easeOut' })
    }
    this.bob.resume()
    this.hop?.remove()
    this.hop = this.scene.time.addEvent({ delay: hop.everyMs, loop: true, callback: () => this.hopOnce() })
  }

  private lower(animate: boolean): void {
    this.hop?.remove()
    this.hop = undefined
    this.bob.pause()
    this.scene.tweens.killTweensOf(this.balloon)
    if (!animate) {
      this.balloon.setVisible(false)
      return
    }
    const { balloon } = MAILBOX
    this.scene.tweens.add({
      targets: this.balloon,
      scale: balloon.popScale,
      alpha: 0,
      duration: balloon.popMs,
      ease: 'Quad.easeOut',
      onComplete: () => this.balloon.setVisible(false),
    })
    this.burst()
  }

  /** Paper specks fly out of the balloon, like a chosen bubble's. */
  private burst(): void {
    const { width, height } = this.balloonSize
    const middleY = this.balloon.y - height * MAILBOX.balloon.iconBottom + height / 2
    this.specks.forEach((speck, i) => {
      const angle = (i / this.specks.length) * Math.PI * 2
      const reach = width / 2 + BUBBLE_FEEL.speckReach
      this.scene.tweens.killTweensOf(speck)
      speck.setPosition(this.balloon.x, middleY).setAlpha(1).setVisible(true)
      this.scene.tweens.add({
        targets: speck,
        x: Math.round(this.balloon.x + Math.cos(angle) * reach),
        y: Math.round(middleY + Math.sin(angle) * reach),
        alpha: 0,
        duration: BUBBLE_FEEL.speckMs,
        ease: 'Quad.easeOut',
        onComplete: () => speck.setVisible(false),
      })
    })
  }

  /** A small hop from the foot: squash, stretch, rest. */
  private hopOnce(): void {
    const { squashY, stretchY, squashMs, stretchMs, settleMs } = MAILBOX.hop
    this.scene.tweens.killTweensOf(this.mailbox)
    this.mailbox.setScale(1)
    this.scene.tweens.chain({
      targets: this.mailbox,
      tweens: [
        { scaleY: squashY, scaleX: 2 - squashY, duration: squashMs, ease: 'Quad.easeOut' },
        { scaleY: stretchY, scaleX: 2 - stretchY, duration: stretchMs, ease: 'Quad.easeOut' },
        { scaleY: 1, scaleX: 1, duration: settleMs, ease: 'Quad.easeIn' },
      ],
    })
  }
}
