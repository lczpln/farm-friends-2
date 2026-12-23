import { itemInfo, VILLAGE_NPCS, type VillageNpcId, type VillageOrder } from '@ff2/shared'
import Phaser from 'phaser'
import { BUTTON_FONT_KEY, ICONS_KEY, NAME_FONT_KEY } from '../constants/entry'
import { MENU_SCENE } from '../constants/entryArt'
import { FRIEND_PORTRAIT } from '../constants/friends'
import { ORDERS_FEEL, ORDERS_LOOK, ORDERS_TEXT } from '../constants/orders'
import { COIN_ICON, FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import type { FriendPortraits } from '../ui/friends/FriendPortraits'
import { formatReis } from '../ui/formatReis'
import { ensureRingedDisc } from '../ui/headPortrait'
import { iconFrame } from '../ui/icons'
import { CutPaper } from '../ui/kit/CutPaper'
import { shakeFeel } from '../ui/kit/feel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { PlankButton } from '../ui/kit/PlankButton'
import { addScreenText } from '../ui/paperSlice'

/**
 * One order's card: the NPC's head and name; the item's icon and name; how many the Bolsa holds of how many are asked;
 * the pay by a coin; Entregar or the Feito stamp.
 */
interface OrderCard {
  backdrop: Phaser.GameObjects.Image
  head: Phaser.GameObjects.Image
  npc: Phaser.GameObjects.BitmapText
  item: Phaser.GameObjects.Image
  itemName: Phaser.GameObjects.BitmapText
  have: Phaser.GameObjects.BitmapText
  of: Phaser.GameObjects.BitmapText
  coin: Phaser.GameObjects.Image
  pay: Phaser.GameObjects.BitmapText
  /** The rare seed some orders give besides the pay (#196): "+" and its icon at the right of the item's row. */
  plus: Phaser.GameObjects.BitmapText
  extra: Phaser.GameObjects.Image
  /** Winks on the rare seed's packet; kept out of the paper's pop, which would stop its loop. */
  glint: Phaser.GameObjects.Rectangle
  deliver: PlankButton
  stamp: Phaser.GameObjects.Image
  rule: Phaser.GameObjects.Rectangle
}

/** What the paper moves and fades as one: a card's objects, the paper's parts, the title. */
type PaperPart = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Visible &
  Phaser.GameObjects.Components.AlphaSingle &
  Phaser.GameObjects.Components.Transform

/** Each object of a card, for showing and hiding them together. */
const cardParts = (card: OrderCard): PaperPart[] => [
  card.backdrop,
  card.head,
  card.npc,
  card.item,
  card.itemName,
  card.have,
  card.of,
  card.coin,
  card.pay,
  card.plus,
  card.extra,
  card.stamp,
  card.rule,
]

/** How many of an order's item the Bolsa holds. */
export type HaveOf = (order: VillageOrder) => number

/**
 * The Feito stamp's word painted once into its own texture, so it turns as one picture: a bitmap text turned by its
 * angle loses rows of its letters' pixels.
 */
function stampTexture(scene: Phaser.Scene): string {
  const { key, colour } = ORDERS_LOOK.stamp
  if (scene.textures.exists(key)) return key
  const word = addScreenText(scene, BUTTON_FONT_KEY, ORDERS_TEXT.done)
    .setTintMode(Phaser.TintModes.FILL)
    .setTint(colour)
  const texture = scene.textures.addDynamicTexture(key, Math.ceil(word.width), Math.ceil(word.height))
  if (!texture) throw new Error(`cannot make texture "${key}"`)
  texture.draw(word, 0, 0)
  texture.render()
  word.destroy()
  return key
}

/** Most cards a board shows (orders a day at most). */
const MAX_CARDS = 3

/**
 * The village order board's paper (#194): the Nível menu's parchment over the mural with "Encomendas" in ink and one
 * card per order of the day. It only draws; OrderBoard decides what a press does.
 */
export class OrderPaper {
  private readonly paper: CutPaper
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly empty: Phaser.GameObjects.BitmapText
  private readonly cards: OrderCard[]
  private orders: readonly VillageOrder[] = []
  private open = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly portraits: FriendPortraits,
    onDeliver: (index: number) => void,
    /** What an order pays this player, their reputation's bonus included (#646). */
    private readonly payOf: (order: VillageOrder) => number,
  ) {
    const depth = UI_DEPTH + ORDERS_LOOK.depth
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth)
    // The paper takes taps, so one on it never reaches the world under it.
    for (const part of this.paper.parts) part.setInteractive()
    this.title = addScreenText(scene, BUTTON_FONT_KEY, ORDERS_TEXT.title)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(ORDERS_LOOK.ink)
      .setDepth(depth + 1)
    this.empty = addScreenText(scene, LABEL_FONT_KEY, ORDERS_TEXT.empty)
      .setAlpha(ORDERS_LOOK.hintAlpha)
      .setDepth(depth + 1)
    const { backdropKey, radius, ring, colours } = FRIEND_PORTRAIT
    ensureRingedDisc(scene, backdropKey, radius + ring, ring, { ring: colours.ring, fill: colours.backdrop })
    this.cards = Array.from({ length: MAX_CARDS }, (_, index) => this.makeCard(depth, () => onDeliver(index)))
    this.setVisible(false)
  }

  get isOpen(): boolean {
    return this.open
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.open) return false
    const onPaper = this.paper.parts.includes(gameObject as Phaser.GameObjects.Image)
    return onPaper || this.cards.some((card) => card.deliver.owns(gameObject))
  }

  /** Opens with its bottom middle at `at` (screen px), kept inside the screen and below `top`. */
  show(at: ScreenPoint, top: number, orders: readonly VillageOrder[], have: HaveOf): void {
    const { width, padding } = ORDERS_LOOK
    this.orders = orders
    const height = this.contentHeight()
    const screenW = this.scene.scale.width
    const x = Math.round(Phaser.Math.Clamp(at.x - width / 2, padding, Math.max(padding, screenW - width - padding)))
    const y = Math.round(Math.max(top, at.y - height))
    this.paper.place(x, y, width, height)
    this.open = true
    this.setVisible(true)
    this.layout(x, y)
    this.refresh(orders, have)
    this.pop()
  }

  hide(): void {
    this.open = false
    this.setVisible(false)
  }

  /**
   * Shows the orders as they stand now (one delivered; the Bolsa changed): how many the Bolsa holds, red while short,
   * and a faint plank on a card it cannot fill yet, so it reads before any tap (critic, #194).
   */
  refresh(orders: readonly VillageOrder[], have: HaveOf): void {
    this.orders = orders
    this.cards.forEach((card, index) => {
      const order = orders[index]
      if (!order || !this.open) return
      const held = order.done ? order.qty : Math.min(have(order), order.qty)
      const short = held < order.qty
      const ink = short ? ORDERS_LOOK.shortInk : ORDERS_LOOK.readyInk
      card.have.setText(ORDERS_TEXT.have(held)).setTintMode(Phaser.TintModes.FILL).setTint(ink)
      card.of.setText(ORDERS_TEXT.of(order.qty)).setX(card.have.x + card.have.width)
      if (short) card.of.clearTint()
      else card.of.setTintMode(Phaser.TintModes.FILL).setTint(ink)
      card.deliver.setVisible(!order.done)
      card.deliver.setAlpha(short ? ORDERS_LOOK.shortAlpha : 1)
      card.stamp.setVisible(order.done).setScale(1)
    })
  }

  /** The Feito stamp lands on a card: it falls from big onto the paper. */
  stamp(index: number): void {
    const card = this.cards[index]
    if (!card) return
    card.deliver.setVisible(false)
    const { from, ms } = ORDERS_FEEL.stamp
    card.stamp.setVisible(true).setScale(from).setAlpha(0)
    this.scene.tweens.add({ targets: card.stamp, scale: 1, alpha: 1, duration: ms, ease: 'Quad.easeIn' })
  }

  /** The Bolsa lacks what a card asks: its plank shakes and how many it holds swells in red (no toast over a paper). */
  flashShort(index: number): void {
    const card = this.cards[index]
    if (!card) return
    this.shakeDeliver(index)
    const { scale, ms } = ORDERS_LOOK.shortPulse
    this.scene.tweens.killTweensOf(card.have)
    card.have.setScale(1)
    this.scene.tweens.add({ targets: card.have, scale, duration: ms, yoyo: true, ease: 'Quad.easeOut' })
  }

  /** The card's Entregar plank shakes: the delivery was refused. */
  shakeDeliver(index: number): void {
    const card = this.cards[index]
    if (card) shakeFeel(this.scene, [card.deliver.body], ORDERS_FEEL.refusedShake)
  }

  /** The middle of a card's item icon on the screen: where the delivered items fly to. */
  itemCentre(index: number): ScreenPoint | undefined {
    const card = this.cards[index]
    return this.open && card ? { x: card.item.x, y: card.item.y } : undefined
  }

  /** The middle of a card's pay coin on the screen: where the coins leave from. */
  coinCentre(index: number): ScreenPoint | undefined {
    const card = this.cards[index]
    return this.open && card ? { x: card.coin.x + card.coin.width / 2, y: card.coin.y } : undefined
  }

  /** The middle of a card's rare seed icon on the screen (#196): where the seed leaves from. */
  extraCentre(index: number): ScreenPoint | undefined {
    const card = this.cards[index]
    return this.open && card?.extra.visible ? { x: card.extra.x + card.extra.width / 2, y: card.extra.y } : undefined
  }

  /** A card's Entregar plank on the screen (scripted checks). */
  deliverCentre(index: number): ScreenPoint | undefined {
    const card = this.cards[index]
    const order = this.orders[index]
    return this.open && card && order && !order.done ? card.deliver.centre() : undefined
  }

  private makeCard(depth: number, onDeliver: () => void): OrderCard {
    const { scene } = this
    const { backdropKey } = FRIEND_PORTRAIT
    const { rule, plank, stamp } = ORDERS_LOOK
    return {
      backdrop: scene.add
        .image(0, 0, backdropKey)
        .setScrollFactor(0)
        .setDepth(depth + 1),
      head: scene.add
        .image(0, 0, backdropKey)
        .setScrollFactor(0)
        .setDepth(depth + 1),
      npc: addScreenText(scene, NAME_FONT_KEY).setDepth(depth + 1),
      item: scene.add
        .image(0, 0, ICONS_KEY)
        .setScrollFactor(0)
        .setDepth(depth + 1),
      itemName: addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1),
      have: addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1),
      of: addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1),
      coin: scene.add
        .image(0, 0, ICONS_KEY, iconFrame(scene, COIN_ICON))
        .setOrigin(0, 0.5)
        .setScrollFactor(0)
        .setDepth(depth + 1),
      // The reward, in full ink (critic, #194).
      pay: addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1),
      plus: addScreenText(scene, LABEL_FONT_KEY, ORDERS_TEXT.extra).setDepth(depth + 1),
      extra: scene.add
        .image(0, 0, ICONS_KEY)
        .setOrigin(0, 0.5)
        .setScrollFactor(0)
        .setDepth(depth + 1),
      glint: this.makeGlint(depth + 2),
      deliver: new PlankButton(scene, { text: ORDERS_TEXT.deliver }, plank, depth + 2, onDeliver),
      stamp: scene.add
        .image(0, 0, stampTexture(scene))
        .setAngle(stamp.angle)
        .setScrollFactor(0)
        .setDepth(depth + 2),
      rule: scene.add
        .rectangle(0, 0, 1, rule.width, rule.colour, rule.alpha)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depth + 1),
    }
  }

  /** The title on top, then the cards; the empty word when the day has none. */
  private contentHeight(): number {
    const { padding, titleGap, card } = ORDERS_LOOK
    const body = this.orders.length > 0 ? this.orders.length * card : this.empty.height
    return Math.ceil(padding * 2 + this.title.height + titleGap + body)
  }

  private layout(x: number, y: number): void {
    const { width, padding, titleGap } = ORDERS_LOOK
    this.title.setPosition(Math.round(x + width / 2 - this.title.width / 2), y + padding)
    const top = this.title.y + this.title.height + titleGap
    this.empty.setPosition(Math.round(x + width / 2 - this.empty.width / 2), top).setVisible(this.orders.length === 0)
    this.cards.forEach((card, index) => {
      const order = this.orders[index]
      for (const part of cardParts(card)) part.setVisible(order !== undefined)
      card.deliver.setVisible(order !== undefined)
      card.glint.setVisible(false)
      if (order) this.layoutCard(card, order, x, top + index * ORDERS_LOOK.card, index < this.orders.length - 1)
    })
  }

  /**
   * One card from its top: the head and the NPC's name in the left column; the item's icon and name, then how many the
   * Bolsa holds of how many are asked with the pay at the right, then the plank at the right.
   */
  private layoutCard(card: OrderCard, order: VillageOrder, x: number, top: number, ruled: boolean): void {
    const {
      width,
      padding,
      card: cardHeight,
      cardPad,
      headColumn,
      nameGap,
      gap,
      lineGap,
      countGap,
      plank,
    } = ORDERS_LOOK
    const { capTop, capHeight, coinLift } = ORDERS_LOOK
    const radius = FRIEND_PORTRAIT.radius + FRIEND_PORTRAIT.ring
    const headX = Math.round(x + padding + headColumn / 2)
    const headY = Math.round(top + cardPad + radius)
    card.backdrop.setPosition(headX, headY)
    card.head.setPosition(headX, headY).setTexture(FRIEND_PORTRAIT.backdropKey)
    this.paintHead(card, order.npc as VillageNpcId)
    card.npc.setText(ORDERS_TEXT.npc(VILLAGE_NPCS[order.npc as VillageNpcId]?.name ?? order.npc))
    card.npc.setPosition(Math.round(headX - card.npc.width / 2), headY + radius + nameGap)

    const column = Math.round(x + padding + headColumn + gap)
    const right = x + width - padding
    card.item.setFrame(iconFrame(this.scene, order.itemId))
    const rowA = Math.round(top + cardPad + card.item.height / 2)
    card.item.setPosition(Math.round(column + card.item.width / 2), rowA)
    card.itemName.setText(this.itemName(order))
    card.itemName.setPosition(column + card.item.width + gap, Math.round(rowA - card.itemName.height / 2))

    // The second row by its capitals' top; texts by their own top, which stands capTop above them.
    const rowB = Math.round(rowA + card.item.height / 2 + countGap)
    const textY = rowB - capTop
    card.have.setPosition(column, textY)
    card.of.setPosition(column, textY)
    card.pay.setText(formatReis(this.payOf(order)))
    card.pay.setPosition(right - card.pay.width, textY)
    card.coin.setPosition(card.pay.x - card.coin.width, Math.round(rowB + capHeight / 2 - coinLift))
    card.plus.setVisible(order.extra !== null)
    card.extra.setVisible(order.extra !== null)
    card.glint.setVisible(order.extra !== null)
    if (order.extra) {
      card.extra.setFrame(iconFrame(this.scene, order.extra))
      // On the item's row at the right, over the coin: the second row is full with what is held and the pay.
      card.extra.setPosition(right - card.extra.width, rowA)
      const { inset } = ORDERS_LOOK.glint
      card.glint.setPosition(right - inset, Math.round(rowA - card.extra.height / 2 + inset))
      card.plus.setPosition(
        card.extra.x - ORDERS_LOOK.extraGap - card.plus.width,
        Math.round(rowA - card.plus.height / 2),
      )
    }

    const rowC = Math.round(rowB + capHeight + lineGap + plank.h / 2)
    const plankX = right - ORDERS_LOOK.plankInset - plank.w / 2
    card.deliver.setCentre(plankX, rowC)
    card.stamp.setPosition(Math.round(plankX), rowC)
    card.rule
      .setPosition(x + padding, Math.round(top + cardHeight))
      .setSize(width - padding * 2, ORDERS_LOOK.rule.width)
      .setVisible(ruled)
  }

  private itemName(order: VillageOrder): string {
    return (itemInfo(order.itemId)?.name ?? order.itemId).toLowerCase()
  }

  /** One art px of white that winks slowly forever (cheap: one tween per card, hidden with the card). */
  private makeGlint(depth: number): Phaser.GameObjects.Rectangle {
    const { size, colour, ms, holdMs } = ORDERS_LOOK.glint
    const glint = this.scene.add.rectangle(0, 0, size, size, colour).setScrollFactor(0).setDepth(depth).setAlpha(0)
    this.scene.tweens.add({ targets: glint, alpha: 1, duration: ms, yoyo: true, repeat: -1, repeatDelay: holdMs })
    return glint
  }

  /** The NPC's head on its disc, once painted (the disc alone until then). */
  private paintHead(card: OrderCard, npc: VillageNpcId): void {
    const look = VILLAGE_NPCS[npc]?.look
    if (!look) return
    void this.portraits.portraitOf(look).then((key) => {
      if (key && this.open && card.head.active) card.head.setTexture(key)
    })
  }

  /** The paper rises a little as it fades in, like the other panels (FEEL.popOffset over FEEL.popMs). */
  private pop(): void {
    const parts: PaperPart[] = [...this.paper.parts, this.title, ...this.cards.flatMap((card) => cardParts(card))]
    for (const part of parts) {
      const home = part.y
      const alpha = part.alpha
      this.scene.tweens.killTweensOf(part)
      part.setAlpha(0).setY(home + FEEL.popOffset)
      this.scene.tweens.add({ targets: part, y: home, alpha, duration: FEEL.popMs, ease: 'Quad.easeOut' })
    }
  }

  /** Shows or hides the paper and its title; the cards and the empty word show only through layout. */
  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    this.title.setVisible(visible)
    if (visible) return
    this.empty.setVisible(false)
    for (const card of this.cards) {
      for (const part of cardParts(card)) part.setVisible(false)
      card.deliver.setVisible(false)
      card.glint.setVisible(false)
    }
  }
}
