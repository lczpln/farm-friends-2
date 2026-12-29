import { itemInfo, ORDER_CUSTOMERS, type OrderNpc, type VillageOrder } from '@ff2/shared'
import Phaser from 'phaser'
import type { DialogVoice } from '../audio/dialogVoice'
import { TypingPace } from '../audio/speechSounds'
import { ICONS_KEY, NAME_FONT_KEY, TIMING } from '../constants/entry'
import { HUD_SCENE } from '../constants/entryArt'
import { FRIEND_PORTRAIT } from '../constants/friends'
import { ORDERS_FEEL, ORDERS_LOOK, ORDERS_TEXT } from '../constants/orders'
import { LABEL_FONT_KEY } from '../constants/ui'
import type { FriendPortraits } from '../ui/friends/FriendPortraits'
import { iconFrame } from '../ui/icons'
import { buzz, prefersReducedMotion, shakeFeel, squashFeel } from '../ui/kit/feel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import { PlankButton } from '../ui/kit/PlankButton'
import { ensurePressedSlotTexture } from '../ui/kit/pressedSlot'
import { addScreenText } from '../ui/paperSlice'
import { centreInkOn } from '../ui/textInk'
import { wrapWords } from '../ui/wrapWords'
import { OrderStub } from './OrderStub'
import { ensureOrderStamp, ensureTicketHalf } from './orderTicketArt'
import { addPaperShade } from './paperShade'
import { burstSpecks } from './paperSpecks'

/**
 * One order pinned on the board: the light paper is the ask (whose, what, how many the Bolsa holds, Entregar), the
 * golden stub past the perforation is the pay. It draws and plays the beats of its own delivery; OrderBoard says when.
 * Every beat is safe after `destroy`, so a board closed halfway through a delivery stops drawing and nothing else.
 */
export class OrderTicket {
  private readonly root: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  private readonly stub: OrderStub
  private readonly head: Phaser.GameObjects.Container
  private readonly who: Phaser.GameObjects.BitmapText
  private readonly slot: Phaser.GameObjects.Container
  private readonly itemName: Phaser.GameObjects.BitmapText
  private readonly bar: FramedProgressBar
  private readonly count: Phaser.GameObjects.BitmapText
  private readonly plank: PlankButton
  /** Entregar was pressed and its stamp has not landed yet. */
  private delivering = false
  private readonly missing: Phaser.GameObjects.BitmapText
  private readonly stampMark: Phaser.GameObjects.Image
  private readonly home: ScreenPoint
  private settled = false
  private shaking: Phaser.Tweens.Tween | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    portraits: FriendPortraits,
    private readonly order: VillageOrder,
    private readonly index: number,
    at: ScreenPoint,
    private readonly depth: number,
    onPress: () => void,
  ) {
    const { ticket, head, asks, pin, slot, ask, action, stamp } = ORDERS_LOOK
    this.home = { ...at }
    const { look, name } = ORDER_CUSTOMERS[order.npc as OrderNpc]

    this.paper = scene.add.image(0, 0, ensureTicketHalf(scene, 'body', index, false)).setOrigin(0, 0)
    const face = scene.add.image(0, 0, FRIEND_PORTRAIT.backdropKey)
    void portraits.portraitOf(look).then((key) => key && face.active && face.setTexture(key))
    this.head = scene.add.container(head.x, head.y, [scene.add.image(0, 0, FRIEND_PORTRAIT.backdropKey), face])
    this.who = addScreenText(scene, NAME_FONT_KEY, ORDERS_TEXT.asks(name)).setPosition(asks.x, asks.y)

    ensurePressedSlotTexture(scene, slot.key, slot.size)
    const item = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, order.itemId))
    this.slot = scene.add.container(slot.x, slot.y, [scene.add.image(0, 0, slot.key), item])
    this.itemName = this.writeName(itemInfo(order.itemId)?.name ?? order.itemId)
    this.bar = new FramedProgressBar(scene, 0, ask.barY, HUD_SCENE.progress, HUD_SCENE.progressFill)
    this.bar.setX(ask.x + this.bar.width / 2)
    this.count = addScreenText(scene, LABEL_FONT_KEY).setPosition(ask.x + this.bar.width + ask.countGap, ask.countY)

    this.plank = new PlankButton(
      scene,
      { text: ORDERS_TEXT.deliver },
      { w: action.width, h: action.height },
      0,
      onPress,
    )
    this.plank.setCentre(ticket.bodyWidth / 2, action.y)
    this.missing = addScreenText(scene, LABEL_FONT_KEY)
    this.stampMark = scene.add.image(stamp.x, stamp.y, ensureOrderStamp(scene)).setAngle(stamp.angle).setVisible(false)
    this.stub = new OrderStub(scene, index, order.extra)

    this.root = scene.add
      .container(at.x, at.y, [
        addPaperShade(scene, this.paper),
        this.paper,
        this.who,
        ...this.ask,
        this.plank.body,
        this.missing,
        this.stampMark,
        this.stub.body,
        this.head,
        scene.add.image(pin.x, pin.y, pin.key),
      ])
      .setScrollFactor(0)
      .setDepth(depth)
    // The whole paper takes taps: they never reach the world, and a short order answers anywhere on it.
    const wholePaper = new Phaser.Geom.Rectangle(0, 0, ticket.bodyWidth + ticket.stubWidth, ticket.height)
    this.root
      .setInteractive(wholePaper, Phaser.Geom.Rectangle.Contains)
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.missing.visible && onPress())
  }

  /** A long name goes in the small capitals, whole: never squeezed, never a word less. */
  private writeName(name: string): Phaser.GameObjects.BitmapText {
    const { ask, ticket } = ORDERS_LOOK
    const text = addScreenText(this.scene, LABEL_FONT_KEY, name.toLowerCase()).setPosition(ask.x, ask.nameY)
    if (ask.x + text.width + ask.nameGap <= ticket.bodyWidth) return text
    text.destroy()
    return addScreenText(this.scene, NAME_FONT_KEY, name.toLocaleUpperCase('pt-BR')).setPosition(ask.x, ask.longNameY)
  }

  /** The stamp is on it and nothing on it moves any more. */
  get isSettled(): boolean {
    return this.settled
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.root || this.plank.owns(gameObject)
  }

  destroy(): void {
    this.root.destroy()
  }

  /** The ask against what the Bolsa holds, and the pay. A delivered order keeps the pay it had. */
  refresh(held: number, reward: { reis: number; xp: number }, done: boolean): void {
    if (!this.alive) return
    const { ink, bar, action, ticket } = ORDERS_LOOK
    const { qty } = this.order
    const short = !done && held < qty
    const fill = short ? bar.short : bar.ready
    const shown = done ? qty : Math.min(held, qty)
    this.bar.setProgress(shown / qty).tintFill(fill.top, fill.bottom)
    this.count
      .setText(ORDERS_TEXT.count(shown, qty))
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(short ? ink.short : ink.ready)
    this.plank.setVisible(this.delivering || (!done && !short))
    this.missing.setVisible(short)
    if (short) centreInkOn(this.missing.setText(ORDERS_TEXT.missing(qty - held)), ticket.bodyWidth / 2, action.y)
    if (!done) this.stub.setReward(reward.reis, reward.xp)
  }

  /** Delivered before the board opened: stamped, its stub gone, the paper pale. */
  rest(): void {
    this.settled = true
    this.stampMark.setVisible(true)
    this.stub.hide()
    this.bar.setVisible(false)
    this.count.setVisible(false)
    this.sayName()
    this.spend(0)
  }

  /** Slapped onto the board as it opens. */
  pinUp(delayMs: number, onPinned: () => void): void {
    const { ticketFrom, ticketMs } = ORDERS_FEEL.open
    const moving = !prefersReducedMotion()
    this.root.setAlpha(0).setY(this.home.y - (moving ? ticketFrom : 0))
    this.scene.tweens.add({
      targets: this.root,
      alpha: { value: 1, ease: 'Expo.easeOut' },
      y: { value: this.home.y, ease: 'Back.easeOut' },
      delay: delayMs,
      duration: ticketMs,
      onStart: onPinned,
    })
  }

  // --- the delivery's beats --------------------------------------------------------------------------------------------

  /** An item lands in the slot: the slot squashes and the ticket gives a little under it. */
  thud(): void {
    if (!this.alive || prefersReducedMotion()) return
    const { give, giveMs, ...squash } = ORDERS_FEEL.thud
    squashFeel(this.scene, this.slot, squash)
    this.jolt(give, giveMs, 'Linear')
  }

  /** The stamp falls on the ticket; `onHit` as it touches the paper. */
  stamp(onHit: () => void): void {
    if (!this.alive) return
    const { from, ms, fadeMs } = ORDERS_FEEL.stamp
    this.root.setDepth(this.depth + ORDERS_LOOK.layer.delivering - ORDERS_LOOK.layer.ticket)
    this.stampMark
      .setVisible(true)
      .setAlpha(0)
      .setScale(prefersReducedMotion() ? 1 : from)
    this.scene.tweens.add({ targets: this.stampMark, alpha: 1, duration: fadeMs })
    this.scene.tweens.add({
      targets: this.stampMark,
      scale: 1,
      duration: ms,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (!this.alive) return
        this.delivering = false
        this.plank.setVisible(false)
        onHit()
        this.inkSpreads()
      },
    })
  }

  private inkSpreads(): void {
    const { squash, squashMs, buzzMs } = ORDERS_FEEL.stamp
    buzz(buzzMs)
    if (prefersReducedMotion()) return
    this.scene.tweens.add({ targets: this.stampMark, scale: squash, duration: squashMs, yoyo: true })
    const { x, y, width } = this.stampMark
    const rim = { x, y, halfWidth: width / 2, halfHeight: ORDERS_FEEL.specks.stamp.halfHeight }
    burstSpecks(this.scene, this.root, rim, ORDERS_FEEL.specks.stamp)
    this.hopHead(ORDERS_FEEL.hop.stamp)
  }

  /** The stamp's blow on the wood pushes the ticket down, this one the most. */
  takeBlow(px: number): void {
    if (this.alive && !prefersReducedMotion()) this.jolt(px, ORDERS_FEEL.blow.ms, 'Back.easeOut')
  }

  /** The stub comes off along the holes. */
  tear(): void {
    if (!this.alive) return
    this.paper.setTexture(ensureTicketHalf(this.scene, 'body', this.index, true))
    this.stub.tear()
    if (prefersReducedMotion()) return
    const { bodyWidth, height } = ORDERS_LOOK.ticket
    const { tear } = ORDERS_FEEL.specks
    const holes = { x: bodyWidth, y: height / 2, halfWidth: tear.halfWidth, halfHeight: height / 2 }
    burstSpecks(this.scene, this.root, holes, tear)
  }

  hidePay(): void {
    if (this.alive) this.stub.hidePay()
  }

  hideXp(): void {
    if (this.alive) this.stub.hideXp()
  }

  popSeed(): void {
    if (this.alive) this.stub.popSeed()
  }

  hideSeed(): void {
    if (this.alive) this.stub.hideSeed()
  }

  /** Paid out: the empty stub falls off and the ticket goes pale. */
  dropStub(): void {
    if (!this.alive) return
    this.stub.drop()
    this.spend(ORDERS_FEEL.drop.spendMs)
  }

  /** The NPC's thanks, typed where the ask was; heard in `voice` (none for a note), `onRead` once it can be read. */
  reply(line: string, speed: number, voice: DialogVoice, onRead: () => void): void {
    if (!this.alive) return
    const { reply } = ORDERS_LOOK
    const { clearMs, startMs } = ORDERS_FEEL.reply
    this.sayName()
    this.scene.tweens.killTweensOf([...this.ask])
    this.scene.tweens.add({ targets: [...this.ask], alpha: 0, duration: clearMs })
    this.hopHead(ORDERS_FEEL.hop.reply)

    const words = addScreenText(this.scene, LABEL_FONT_KEY)
      .setPosition(reply.x, reply.y)
      .setLineSpacing(reply.lineSpacing)
    this.root.addAt(words, this.root.getIndex(this.stampMark))
    const text = wrapWords(line, (row) => words.setText(row).width <= reply.width).join('\n')
    words.setText('')
    voice.startLine(text)
    const pace = new TypingPace(text, TIMING.typewriterCharMs / speed)
    const typed = { ms: 0 }
    this.scene.tweens.add({
      targets: typed,
      ms: pace.durationMs,
      delay: startMs,
      duration: pace.durationMs,
      onUpdate: () => {
        if (!this.alive) return
        const shown = pace.shownAt(typed.ms)
        if (words.text.length === shown) return
        words.setText(text.slice(0, shown))
        voice.reached(shown)
      },
      onComplete: () => {
        this.scene.time.delayedCall(ORDERS_FEEL.gather.afterReplyMs, () => {
          this.settled = true
          if (this.alive) onRead()
        })
      },
    })
  }

  /** Every ticket of the day is stamped: it slides to the board's middle, over the column its stub left. */
  slideTo(x: number, ms: number): void {
    this.home.x = x
    if (ms === 0 || prefersReducedMotion()) this.root.setX(x)
    else this.scene.tweens.add({ targets: this.root, x, duration: ms, ease: 'Back.easeOut' })
  }

  // --- refusals --------------------------------------------------------------------------------------------------------

  /** Not enough in the Bolsa: what is missing shakes and the count swells. */
  flashShort(): void {
    this.shake([this.missing, this.slot])
    squashFeel(this.scene, this.count, ORDERS_FEEL.shortPulse)
  }

  shakeDeliver(): void {
    this.shake([this.plank.body])
  }

  /** One shake at a time: a second one would take the middle of a swing for the parts' place. */
  private shake(parts: readonly (Phaser.GameObjects.Container | Phaser.GameObjects.BitmapText)[]): void {
    if (this.shaking?.isPlaying()) return
    this.shaking = shakeFeel(this.scene, parts, ORDERS_FEEL.refusedShake)
  }

  // --- places on the screen --------------------------------------------------------------------------------------------

  get itemCentre(): ScreenPoint | undefined {
    return this.onScreen(this.slot)
  }

  get coinCentre(): ScreenPoint | undefined {
    return this.alive ? this.onScreen(this.stub.coinAt) : undefined
  }

  get xpCentre(): ScreenPoint | undefined {
    return this.alive ? this.onScreen(this.stub.xpAt) : undefined
  }

  get seedCentre(): ScreenPoint | undefined {
    return this.alive ? this.onScreen(this.stub.seedAt) : undefined
  }

  /** Entregar stays held down from the press until a refusal, or until the stamp lands in its place. */
  holdDeliver(held: boolean): void {
    this.delivering = held
    if (this.alive) this.plank.setHeld(held)
  }

  /** The Entregar plank while it can be pressed. */
  get deliverCentre(): ScreenPoint | undefined {
    return this.plank.visible && !this.delivering ? this.onScreen(this.plank.centre()) : undefined
  }

  private onScreen(part: ScreenPoint | undefined): ScreenPoint | undefined {
    return this.alive && part ? { x: this.home.x + part.x, y: this.home.y + part.y } : undefined
  }

  private get alive(): boolean {
    return this.root.active
  }

  /** What is asked: it goes pale with the paper and leaves for the NPC's thanks. */
  private get ask(): readonly (Phaser.GameObjects.Container | Phaser.GameObjects.BitmapText)[] {
    return [this.slot, this.itemName, this.bar, this.count]
  }

  /** Once delivered they no longer ask: only their name stays over the ticket. */
  private sayName(): void {
    this.who.setText(ORDERS_TEXT.says(ORDER_CUSTOMERS[this.order.npc as OrderNpc].name))
  }

  private jolt(px: number, ms: number, ease: string): void {
    this.scene.tweens.killTweensOf(this.root)
    this.root.setPosition(this.home.x, this.home.y + px)
    this.scene.tweens.add({ targets: this.root, y: this.home.y, duration: ms, ease })
  }

  private hopHead({ px, times }: { px: number; times: number }): void {
    if (prefersReducedMotion()) return
    const { y } = ORDERS_LOOK.head
    this.scene.tweens.killTweensOf(this.head)
    this.head.setY(y)
    this.scene.tweens.add({
      targets: this.head,
      y: y - px,
      duration: ORDERS_FEEL.hop.ms,
      yoyo: true,
      repeat: times - 1,
      ease: 'Quad.easeOut',
    })
  }

  /** A delivered ticket's paper goes pale and its words faint, over `ms` or at once. */
  private spend(ms: number): void {
    const { paper, inkAlpha } = ORDERS_LOOK.ticket.spent
    const [fresh, pale] = [0xffffff, paper].map((colour) => Phaser.Display.Color.IntegerToColor(colour))
    this.paper.setTexture(ensureTicketHalf(this.scene, 'body', this.index, true))
    const fade = { share: ms === 0 ? 1 : 0 }
    const show = () => {
      const { r, g, b } = Phaser.Display.Color.Interpolate.ColorWithColor(fresh!, pale!, 1, fade.share)
      this.paper.setTint(Phaser.Display.Color.GetColor(r, g, b))
    }
    if (ms === 0) {
      show()
      for (const part of this.ask) part.setAlpha(inkAlpha)
      return
    }
    this.scene.tweens.add({ targets: fade, share: 1, duration: ms, onUpdate: show })
    this.scene.tweens.add({ targets: [...this.ask], alpha: inkAlpha, duration: ms })
  }
}
