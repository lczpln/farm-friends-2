import { ORDER_CUSTOMERS, ORDER_NPCS, type VillageOrder } from '@ff2/shared'
import type Phaser from 'phaser'
import { BUTTON_FONT_KEY, HUD_FONT_KEY } from '../constants/entry'
import { CARPENTRY_SCENE } from '../constants/entryArt'
import { FRIEND_PORTRAIT } from '../constants/friends'
import { ORDERS_FEEL, ORDERS_LOOK, ORDERS_TEXT } from '../constants/orders'
import { FEEL, UI_DEPTH } from '../constants/ui'
import type { FriendPortraits } from '../ui/friends/FriendPortraits'
import { ensureRingedDisc } from '../ui/headPortrait'
import { CutPaper } from '../ui/kit/CutPaper'
import { prefersReducedMotion } from '../ui/kit/feel'
import { ensurePixelTexture } from '../ui/kit/pixelTexture'
import { Veil } from '../ui/kit/Veil'
import { WoodButton } from '../ui/kit/WoodButton'
import { addScreenText } from '../ui/paperSlice'
import { centreInkOn } from '../ui/textInk'
import { OrderFoot } from './OrderFoot'
import { OrderTicket } from './OrderTicket'

/** What the board asks of the game: what a press does, and what an order's numbers are for this player now. */
export interface OrderPaperHooks {
  onDeliver: (index: number) => void
  onClose: () => void
  /** A ticket is slapped onto the wood as the board opens. */
  onPinned: () => void
  /** The day's tickets have closed the empty column. */
  onGathered: () => void
  held: (order: VillageOrder) => number
  /** What an order gives this player: réis with their reputation's bonus (#646), and the XP of their Nível. */
  reward: (order: VillageOrder) => { reis: number; xp: number }
  /** The time left until the board turns, in words. */
  resetsIn: () => string
}

/**
 * The village order board on the screen (#194, redone 2026-12-24): a wood board under the HUD, the world dimmed behind
 * it, one ticket per order of the day. It only draws; OrderBoard decides what a press does.
 */
export class OrderPaper {
  private readonly veil: Veil
  private readonly wood: CutPaper
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly empty: Phaser.GameObjects.BitmapText
  private readonly foot: OrderFoot
  private readonly close: WoodButton
  private tickets: OrderTicket[] = []
  private orders: readonly VillageOrder[] = []
  private rising: Phaser.Tweens.Tween | undefined
  private open = false
  /** Where the wood rests (it springs up from under it). */
  private top = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly portraits: FriendPortraits,
    private readonly hooks: OrderPaperHooks,
  ) {
    const { layer, board, pin } = ORDERS_LOOK
    this.veil = new Veil(scene)
    this.wood = new CutPaper(scene, CARPENTRY_SCENE.frame, board.corner, UI_DEPTH + layer.wood).takeTaps()
    this.title = addScreenText(scene, BUTTON_FONT_KEY, ORDERS_TEXT.title).setDepth(UI_DEPTH + layer.words)
    this.empty = addScreenText(scene, HUD_FONT_KEY, ORDERS_TEXT.empty).setDepth(UI_DEPTH + layer.words)
    this.foot = new OrderFoot(scene, UI_DEPTH + layer.words)
    this.close = new WoodButton(scene, 'fechar', UI_DEPTH + layer.close, hooks.onClose)
    const { backdropKey, radius, ring, colours } = FRIEND_PORTRAIT
    ensureRingedDisc(scene, backdropKey, radius + ring, ring, { ring: colours.ring, fill: colours.backdrop })
    ensurePixelTexture(scene, pin)
    // The heads are painted before the first look at the board, so none pops in on it.
    for (const npc of ORDER_NPCS) void portraits.portraitOf(ORDER_CUSTOMERS[npc].look)
    this.setVisible(false)
  }

  get isOpen(): boolean {
    return this.open
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.open) return false
    const onWood = this.wood.parts.includes(gameObject as Phaser.GameObjects.Image)
    return onWood || this.close.owns(gameObject) || this.tickets.some((ticket) => ticket.owns(gameObject))
  }

  /** The ticket of an order while the board that holds it is open. */
  ticket(index: number): OrderTicket | undefined {
    return this.tickets[index]
  }

  /** Springs up under `top` (the HUD's bottom, screen px), then its tickets are slapped onto it one by one. */
  show(top: number, orders: readonly VillageOrder[]): void {
    this.open = true
    this.veil.show(ORDERS_LOOK.dimAlpha)
    this.setVisible(true)
    this.top = top + ORDERS_LOOK.board.top
    this.lay(orders)
    this.springUp()
    const { firstTicketMs, everyMs } = ORDERS_FEEL.open
    this.tickets.forEach((ticket, i) => ticket.pinUp(firstTicketMs + i * everyMs, this.hooks.onPinned))
  }

  hide(): void {
    this.open = false
    this.rising?.remove()
    this.veil.hide()
    this.setVisible(false)
    this.clearTickets()
  }

  /** The orders after an answer, or what the Bolsa holds. A new day's orders take the board over. */
  refresh(orders: readonly VillageOrder[]): void {
    if (!this.open) return
    if (!sameOrders(this.orders, orders)) {
      this.lay(orders)
      return
    }
    this.orders = orders
    this.fill()
  }

  /** Reads the time left again. */
  updateFoot(): void {
    const { board } = ORDERS_LOOK
    const { x, y, width, height } = this.wood
    this.foot.place(x + width / 2, y + height - board.foot / 2, this.hooks.resetsIn())
  }

  /** The stamp's blow on ticket `index` shakes the whole board. */
  takeBlow(index: number): void {
    const { own, others } = ORDERS_FEEL.blow
    this.tickets.forEach((ticket, i) => ticket.takeBlow(i === index ? own : others))
  }

  /** Once every ticket is stamped and read, they close the empty column together and the board says so. */
  gatherIfDone(): void {
    if (this.tickets.length === 0 || !this.tickets.every((ticket) => ticket.isSettled)) return
    const { ms } = ORDERS_FEEL.gather
    this.sayAllDone(ms)
    this.scene.time.delayedCall(ms / 2, () => this.open && this.hooks.onGathered())
  }

  /** Puts the day's orders on the wood, as tall as they need. */
  private lay(orders: readonly VillageOrder[]): void {
    const { board, ticket } = ORDERS_LOOK
    const y = this.top
    this.rising?.remove()
    this.clearTickets()
    this.orders = orders
    const rows = orders.length * ticket.height + Math.max(0, orders.length - 1) * board.gap
    const x = Math.round((this.scene.scale.width - board.width) / 2)
    this.wood.place(x, y, board.width, board.head + (rows || board.emptyHeight) + board.foot)
    this.empty.setVisible(orders.length === 0)
    this.setTitle(ORDERS_TEXT.title)
    this.placeWords()
    this.tickets = orders.map(
      (order, index) =>
        new OrderTicket(
          this.scene,
          this.portraits,
          order,
          index,
          { x: x + board.side, y: y + board.head + index * (ticket.height + board.gap) },
          UI_DEPTH + ORDERS_LOOK.layer.ticket,
          () => this.hooks.onDeliver(index),
        ),
    )
    this.fill()
    orders.forEach((order, index) => order.done && this.tickets[index]!.rest())
    if (orders.length > 0 && orders.every((order) => order.done)) this.sayAllDone(0)
  }

  private fill(): void {
    const { held, reward } = this.hooks
    this.orders.forEach((order, index) => this.tickets[index]!.refresh(held(order), reward(order), order.done))
  }

  private sayAllDone(ms: number): void {
    const { board, ticket } = ORDERS_LOOK
    this.setTitle(ORDERS_TEXT.allDone)
    const middle = this.wood.x + Math.round((board.width - ticket.bodyWidth) / 2)
    for (const each of this.tickets) each.slideTo(middle, ms)
  }

  private setTitle(text: string): void {
    this.title.setText(text)
    this.title.setX(Math.round(this.wood.x + (this.wood.width - this.title.width) / 2))
  }

  /** The wood's words and its X, where the wood is now. */
  private placeWords(): void {
    const { board } = ORDERS_LOOK
    const { x, y, width } = this.wood
    this.title.setY(y + board.titleTop)
    centreInkOn(this.empty, x + width / 2, y + board.head + board.emptyHeight / 2)
    this.close.setCentre(
      Math.min(this.scene.scale.width - board.close.screenEdge, x + width - board.close.inset),
      y + board.close.inset,
      this.title.alpha,
    )
    this.updateFoot()
  }

  private springUp(): void {
    const { rise, ms } = ORDERS_FEEL.open
    const { x, width, height } = this.wood
    const spring = { below: prefersReducedMotion() ? 0 : rise, alpha: FEEL.popStartAlpha }
    const show = () => {
      this.wood.place(x, this.top + Math.round(spring.below), width, height).setAlpha(spring.alpha)
      for (const part of [this.title, this.empty, this.foot]) part.setAlpha(spring.alpha)
      this.placeWords()
    }
    show()
    this.rising = this.scene.tweens.add({
      targets: spring,
      below: { value: 0, ease: 'Back.easeOut' },
      alpha: 1,
      duration: ms,
      onUpdate: show,
      onComplete: show,
    })
  }

  private clearTickets(): void {
    for (const ticket of this.tickets) ticket.destroy()
    this.tickets = []
  }

  private setVisible(visible: boolean): void {
    this.wood.setVisible(visible)
    this.title.setVisible(visible)
    this.empty.setVisible(visible && this.orders.length === 0)
    this.foot.setVisible(visible)
    this.close.setVisible(visible)
  }
}

/** Whether two lists are the same day's orders (delivered or not). */
function sameOrders(before: readonly VillageOrder[], now: readonly VillageOrder[]): boolean {
  const asks = (orders: readonly VillageOrder[]) =>
    orders.map(({ npc, itemId, qty }) => `${npc} ${itemId} ${qty}`).join()
  return asks(before) === asks(now)
}
