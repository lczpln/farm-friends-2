import type Phaser from 'phaser'
import { ICONS_KEY, NAME_FONT_KEY } from '../constants/entry'
import { ORDERS_FEEL, ORDERS_LOOK, ORDERS_TEXT } from '../constants/orders'
import { COIN_ICON, LABEL_FONT_KEY } from '../constants/ui'
import { formatReis } from '../ui/formatReis'
import { iconFrame } from '../ui/icons'
import { prefersReducedMotion } from '../ui/kit/feel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { addScreenText } from '../ui/paperSlice'
import { ensureTicketHalf } from './orderTicketArt'
import { addPaperShade } from './paperShade'

/** The golden stub of a ticket: what the order pays, and under it the rare seed some give (#196). */
export class OrderStub {
  /** Placed inside the ticket, its top left on the perforation. */
  readonly body: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  private readonly coin: Phaser.GameObjects.Image
  private readonly amount: Phaser.GameObjects.BitmapText
  private readonly xp: Phaser.GameObjects.BitmapText
  private readonly seed: Phaser.GameObjects.Image | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly index: number,
    extra: string | null,
  ) {
    const { pay, ticket } = ORDERS_LOOK
    this.paper = scene.add.image(0, 0, ensureTicketHalf(scene, 'stub', index, false)).setOrigin(0, 0)
    const word = addScreenText(scene, NAME_FONT_KEY, ORDERS_TEXT.pays)
    word.setPosition(Math.round(pay.x - word.width / 2), pay.wordY)
    this.coin = scene.add.image(pay.x, extra ? pay.coinWithSeedY : pay.coinY, ICONS_KEY, iconFrame(scene, COIN_ICON))
    this.amount = addScreenText(scene, LABEL_FONT_KEY)
    this.xp = addScreenText(scene, NAME_FONT_KEY)
    this.body = scene.add.container(ticket.bodyWidth, 0, [
      addPaperShade(scene, this.paper),
      this.paper,
      word,
      this.coin,
      this.amount,
      this.xp,
    ])
    if (extra) {
      const plus = addScreenText(scene, LABEL_FONT_KEY, ORDERS_TEXT.extra)
      plus.setPosition(pay.x + pay.plus.x, pay.plus.y)
      this.seed = scene.add.image(pay.x + pay.seed.x, pay.seed.y, ICONS_KEY, iconFrame(scene, extra))
      this.body.add([plus, this.seed])
    }
  }

  /** What the order gives this player now: their reputation's bonus (#646) and Nível may change while it is open. */
  setReward(reis: number, xp: number): void {
    const { x, amountBelow, xpBelow } = ORDERS_LOOK.pay
    this.amount.setText(formatReis(reis))
    this.amount.setPosition(Math.round(x - this.amount.width / 2), this.coin.y + amountBelow)
    this.xp.setText(ORDERS_TEXT.xp(xp))
    this.xp.setPosition(Math.round(x - this.xp.width / 2), this.coin.y + xpBelow)
  }

  /** Where the coin, the XP and the seed are, inside the ticket. */
  get coinAt(): ScreenPoint {
    return this.inTicket(this.coin)
  }

  get xpAt(): ScreenPoint {
    return this.inTicket(this.xp.getCenter())
  }

  get seedAt(): ScreenPoint | undefined {
    return this.seed && this.inTicket(this.seed)
  }

  /** Tears off along the holes and waits there for its pay to leave. */
  tear(): void {
    const { x, y, ms } = ORDERS_FEEL.tear
    this.paper.setTexture(ensureTicketHalf(this.scene, 'stub', this.index, true))
    if (prefersReducedMotion()) return
    this.scene.tweens.add({
      targets: this.body,
      x: this.body.x + x,
      y: this.body.y + y,
      duration: ms,
      ease: 'Back.easeOut',
    })
  }

  /** The réis are gone: the coin and its amount, so the XP rises over clean paper. */
  hidePay(): void {
    this.coin.setVisible(false)
    this.amount.setVisible(false)
  }

  hideXp(): void {
    this.xp.setVisible(false)
  }

  /** The seed jumps out of the stub, about to fly. */
  popSeed(): void {
    const { scale, lift, ms } = ORDERS_FEEL.seed
    if (!this.seed || prefersReducedMotion()) return
    this.scene.tweens.add({ targets: this.seed, scale, y: this.seed.y - lift, duration: ms, ease: 'Back.easeOut' })
  }

  hideSeed(): void {
    this.seed?.setVisible(false)
  }

  /** Paid out: the empty stub turns, falls off the board and fades. */
  drop(): void {
    const { fall, angle, fallMs, fadeAfterMs, fadeMs } = ORDERS_FEEL.drop
    if (!prefersReducedMotion()) {
      this.scene.tweens.add({
        targets: this.body,
        y: this.body.y + fall,
        angle,
        duration: fallMs,
        ease: 'Quad.easeIn',
      })
    }
    this.scene.tweens.add({
      targets: this.body,
      alpha: 0,
      delay: fadeAfterMs,
      duration: fadeMs,
      onComplete: () => this.hide(),
    })
  }

  hide(): void {
    this.body.setVisible(false)
  }

  private inTicket(part: ScreenPoint): ScreenPoint {
    return { x: this.body.x + part.x, y: this.body.y + part.y }
  }
}
