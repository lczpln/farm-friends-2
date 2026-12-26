import type Phaser from 'phaser'
import { MAILBOX } from '../constants/mailbox'
import { SignBalloon } from '../world/SignBalloon'

/**
 * The mailbox's signs on the farm (#289): its flag is up while a letter is unread, an envelope balloon bobs over it
 * like the thirst drop over a dry crop, and every few seconds the mailbox gives a small hop. Reading the last letter
 * pops the balloon (it swells, is gone, paper specks burst) and the flag drops. Only the owner sees them.
 */
export class MailboxSigns {
  /** The envelope balloon; its tail's tip rests over the mailbox. */
  private readonly balloon: SignBalloon
  private hop: Phaser.Time.TimerEvent | undefined
  private selected = false
  private waiting = false
  private gift = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mailbox: Phaser.GameObjects.Image,
  ) {
    const { balloon } = MAILBOX
    this.balloon = new SignBalloon(scene, balloon.icon, balloon, () => ({
      x: mailbox.x,
      y: Math.round(mailbox.y - mailbox.displayOriginY - balloon.gap),
    }))
  }

  /** Keep the flag raised, but avoid a second envelope or gift behind the action bubbles. */
  setSelected(selected: boolean): void {
    this.selected = selected
    this.balloon.setHidden(selected)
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
    if (unread) this.balloon.setIcon(gift ? MAILBOX.balloon.gift : MAILBOX.balloon.icon)
    this.waiting = unread
    const { frames, hop } = MAILBOX
    this.mailbox.setFrame(unread ? frames.flagUp : frames.flagDown)
    this.hop?.remove()
    this.hop = undefined
    if (unread) {
      this.balloon.raise(animate)
      this.hop = this.scene.time.addEvent({ delay: hop.everyMs, loop: true, callback: () => this.hopOnce() })
    } else this.balloon.lower(animate && !this.selected)
  }

  destroy(): void {
    this.hop?.remove()
    this.balloon.destroy()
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
