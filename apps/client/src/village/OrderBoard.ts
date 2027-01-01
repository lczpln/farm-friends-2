import type { Room } from '@colyseus/sdk'
import {
  checkDeliverOrder,
  isOrderNpc,
  NPCS,
  ORDER_NPCS,
  nextOrdersAt,
  ORDER_LINES,
  ORDER_NOTES,
  ORDER_REFUSAL,
  orderDay,
  orderPayFor,
  orderXp,
  totalOf,
  VILLAGE_MSG,
  type DeliverOrderRequest,
  type OrdersReply,
  type VillageOrder,
  type XpGain,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { DialogVoice, type SpeechPlay } from '../audio/dialogVoice'
import { SOUND } from '../constants/audio'
import { NPC_VOICES } from '../constants/npcs'
import { ORDERS_CLOCK_MS, ORDERS_FEEL, ORDERS_LOOK, ORDERS_SOUND } from '../constants/orders'
import { COIN_ICON, MONEY_FLIGHT, UI_DEPTH } from '../constants/ui'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import { waitWords } from '../ui/duration'
import type { FarmHud } from '../ui/FarmHud'
import { FriendPortraits } from '../ui/friends/FriendPortraits'
import { DEFAULT_FLIGHT, FlyingIcons, type FlightLook, type ScreenPoint } from '../ui/kit/FlyingIcons'
import { FloatingLabels } from '../ui/kit/FloatingLabels'
import { XpFlight } from '../ui/hud/XpFlight'
import type { LevelUpCelebration } from '../ui/levelUp/LevelUpCelebration'
import { deliveryBeats, type DeliveryBeats } from './deliveryBeats'
import { OnFirstOpen } from '../ui/window/OnFirstOpen'
import { OrderPaper } from './OrderPaper'
import type { OrderTicket } from './OrderTicket'

type Delivery = NonNullable<OrdersReply['delivered']>

/** The rare seed leaves big and with a trail: it is the prize of the order. */
const SEED_FLIGHT: FlightLook = { ...DEFAULT_FLIGHT, startScale: ORDERS_FEEL.seed.scale, trail: true }

export interface OrderBoardParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  hud: FarmHud
  bag: BagPanel
  audio: GameAudio
  levelUp: LevelUpCelebration
}

/**
 * The village order board (#194), any hour: tapping the mural asks the room for today's orders (drawn on the first
 * read after 05:00) and opens the board. A delivery shows on the server's answer: the items land on the ticket, the
 * stamp falls, the stub tears off and pays into the réis and the Nível, its seed flies into the Bolsa, and the NPC thanks on the
 * ticket itself. A press without enough in the Bolsa is answered at once.
 */
export class OrderBoard {
  private readonly paper: OnFirstOpen<OrderPaper>
  /** Items, coins and seeds fly over the tickets. */
  private readonly flying: FlyingIcons
  private readonly xp: XpFlight
  /** What a read under way is for: opening the board, or the new day's orders on an open one. */
  private asking: 'open' | 'renew' | undefined
  private sending = false
  /** The ticket whose Entregar waits for the server. */
  private waiting?: OrderTicket
  private clock: Phaser.Time.TimerEvent | undefined

  constructor(private readonly parts: OrderBoardParts) {
    const { scene, store, audio, room } = parts
    this.xp = new XpFlight({ ...parts, labels: new FloatingLabels(scene) })
    this.flying = new FlyingIcons(scene, UI_DEPTH + ORDERS_LOOK.layer.flying)
    const portraits = new FriendPortraits(scene)
    // The heads are painted before the first look at the board, so none pops in on it.
    for (const npc of ORDER_NPCS) void portraits.portraitOf(NPCS[npc].look)
    this.paper = new OnFirstOpen(
      () =>
        new OrderPaper(scene, portraits, {
          onDeliver: (index) => this.choose(index),
          onClose: () => this.onClosed(),
          onPinned: () => audio.play(SOUND.pieceLand),
          onGathered: () => audio.play(SOUND.pieceLand),
          held: (order) => this.held(order),
          reward: (order) => ({
            reis: orderPayFor(store.doc, order.pay, store.now()),
            xp: orderXp(store.doc.progress.level),
          }),
          resetsIn: () => waitWords(nextOrdersAt(store.now()) - store.now()),
        }),
    )
    onRoomMessage<OrdersReply>(room, VILLAGE_MSG.orders, (reply) => this.onOrders(reply))
  }

  /** Asks for today's orders; the board opens on the answer (the farmer stands by the mural). */
  open(): void {
    if (!this.paper.isOpen) this.ask('open')
  }

  private onClosed(): void {
    this.clock?.remove()
    this.parts.audio.play(SOUND.close)
  }

  /** A ticket's Entregar plank on the screen (scripted checks). */
  deliverCentre(index: number): ScreenPoint | undefined {
    return this.paper.made?.ticket(index)?.deliverCentre
  }

  private get orders(): readonly VillageOrder[] {
    return this.parts.store.doc.orders.list
  }

  private held(order: VillageOrder): number {
    return totalOf(this.parts.store.doc.inventory, order.itemId)
  }

  private ask(why: 'open' | 'renew'): void {
    if (this.asking) return
    if (sendIfOpen(this.parts.room, VILLAGE_MSG.readOrders, {})) this.asking = why
  }

  /** The time left goes on; at 05:00 the open board asks for the new day's orders. */
  private tick(): void {
    const { store } = this.parts
    this.paper.made?.updateFoot()
    if (orderDay(store.now()) !== store.doc.orders.day) this.ask('renew')
  }

  private choose(index: number): void {
    const { audio, bag, room, store } = this.parts
    const order = this.orders[index]
    if (!order || order.done || this.sending) return
    if (this.held(order) < order.qty) {
      audio.play(SOUND.denied)
      this.paper.made?.ticket(index)?.flashShort()
      return
    }
    if (checkDeliverOrder(store.doc, index) === ORDER_REFUSAL.bagFull) {
      // The order's seed would not fit (#410): the Entregar plank shakes and the Bolsa hops with its red pip.
      audio.play(SOUND.denied)
      this.paper.made?.ticket(index)?.shakeDeliver()
      bag.refuseFull()
      return
    }
    audio.play(SOUND.tap)
    this.sending = sendIfOpen(room, VILLAGE_MSG.deliverOrder, { index } satisfies DeliverOrderRequest)
    if (!this.sending) return
    this.waiting = this.paper.made?.ticket(index)
    this.waiting?.holdDeliver(true)
  }

  private onOrders(reply: OrdersReply): void {
    const { store, audio, hud } = this.parts
    const read = reply.delivered || reply.refusal ? undefined : this.asking
    if (read) this.asking = undefined
    else {
      this.sending = false
      if (!reply.delivered) this.waiting?.holdDeliver(false)
      this.waiting = undefined
    }
    const { delivered } = reply
    const order = delivered && reply.doc.orders.list[delivered.index]
    const beats =
      delivered && order && deliveryBeats({ qty: order.qty, reis: delivered.reis, withSeed: order.extra !== null })
    // The réis roll as the coins land, not when the doc arrives: set the roll before the store says it changed.
    if (beats) hud.rollNextRiseOver(beats.coinRoll)
    Object.assign(store.doc, reply.doc)
    store.changed()
    if (read === 'open') {
      this.show()
      return
    }
    this.paper.made?.refresh(this.orders)
    if (delivered && order && beats) this.celebrate(order, delivered, beats)
    else if (!read) audio.play(SOUND.denied)
  }

  private show(): void {
    const { audio, hud, scene } = this.parts
    this.paper.get().show(() => hud.bottom, this.orders)
    audio.play(SOUND.open)
    this.clock = scene.time.addEvent({ delay: ORDERS_CLOCK_MS, loop: true, callback: () => this.tick() })
  }

  /** Plays the delivery on its ticket; with the board closed meanwhile, what flies still lands. */
  private celebrate(order: VillageOrder, delivered: Delivery, beats: DeliveryBeats): void {
    const { audio, bag, scene } = this.parts
    const ticket = this.paper.made?.ticket(delivered.index)
    const at = (ms: number, beat: () => void) => scene.time.delayedCall(ms, beat)
    bag.pulseButton()
    this.flying.fly(
      order.itemId,
      bag.buttonCentre(),
      () => ticket?.itemCentre ?? bag.buttonCentre(),
      beats.items,
      () => {
        audio.playInRow(SOUND.itemIn)
        ticket?.thud()
      },
      MONEY_FLIGHT,
    )
    at(beats.stamp, () => ticket?.stamp(() => this.stampHits(delivered.index)))
    at(beats.tear, () => {
      audio.play(SOUND.letter, ORDERS_SOUND.tear.semitones, ORDERS_SOUND.tear.gain)
      ticket?.tear()
    })
    at(beats.coinsLeave, () => this.payOut(ticket, delivered.reis, beats.coins))
    at(beats.coinsGone, () => ticket?.hidePay())
    at(beats.xpLeaves, () => this.giveXp(ticket, delivered.xpGain))
    if (order.extra) {
      const seedId = order.extra
      at(beats.seedPops, () => ticket?.popSeed())
      at(beats.seedLeaves, () => this.giveSeed(ticket, seedId))
    }
    at(beats.dropStub, () => ticket?.dropStub())
    at(beats.reply, () => this.thank(ticket, order, delivered))
  }

  /** The stamp is the peak of the delivery: the seal over a low knock on the wood, and the whole board takes it. */
  private stampHits(index: number): void {
    const { audio } = this.parts
    const { stamp, knock } = ORDERS_SOUND
    audio.play(SOUND.repairSeal, stamp.semitones, stamp.gain)
    audio.play(SOUND.pieceLand, knock.semitones, knock.gain)
    this.paper.made?.takeBlow(index)
  }

  private payOut(ticket: OrderTicket | undefined, reis: number, coins: number): void {
    const { audio, hud } = this.parts
    let landed = 0
    this.flying.fly(
      COIN_ICON,
      ticket?.coinCentre ?? hud.coinCentre(),
      () => hud.coinCentre(),
      coins,
      () => {
        landed++
        if (landed === 1) hud.showChange(reis)
        audio.playInRow(SOUND.coin)
        if (landed === coins) audio.play(SOUND.mission)
      },
      MONEY_FLIGHT,
    )
  }

  /** The XP lifts off the stub and flies to the Nível; one that fills it starts its show as it lands. */
  private giveXp(ticket: OrderTicket | undefined, { xp, levelsGained, level }: XpGain): void {
    const from = ticket?.xpCentre
    ticket?.hideXp()
    if (levelsGained > 0) this.parts.levelUp.arm(level - levelsGained, level)
    if (from) this.xp.fly(xp, from, { holdMs: ORDERS_FEEL.xp.holdMs })
    else this.xp.landed()
  }

  /** The rare seed an order gives besides its pay (#196) flies from the stub into the Bolsa, which hops. */
  private giveSeed(ticket: OrderTicket | undefined, seedId: string): void {
    const { audio, bag } = this.parts
    const from = ticket?.seedCentre ?? bag.buttonCentre()
    ticket?.hideSeed()
    this.flying.fly(
      seedId,
      from,
      () => bag.buttonCentre(),
      1,
      () => {
        audio.play(SOUND.itemIn)
        bag.pulseButton()
      },
      SEED_FLIGHT,
    )
  }

  /** By day the NPC says their line in their voice; by night they sleep, and it is a note they left, in silence. */
  private thank(ticket: OrderTicket | undefined, { npc }: VillageOrder, { line, note }: Delivery): void {
    if (!isOrderNpc(npc)) return
    const voice = NPC_VOICES[npc]
    const play: SpeechPlay = (id, semitones, gain) => {
      const celebrating = this.parts.levelUp.shownLevel !== null
      if (!note && !celebrating) this.parts.audio.play(id, semitones, gain)
    }
    const speech = new DialogVoice(voice, play, ORDERS_SOUND.voiceGain)
    const words = (note ? ORDER_NOTES : ORDER_LINES)[npc][line] ?? ''
    ticket?.reply(words, voice.speed ?? 1, speech, () => this.paper.made?.gatherIfDone())
  }
}
