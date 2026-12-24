import type { Room } from '@colyseus/sdk'
import {
  checkDeliverOrder,
  ORDER_LINES,
  ORDER_REFUSAL,
  orderPayFor,
  ORDER_NOTES,
  VILLAGE_MSG,
  isOrderNpc,
  isVillageNpcId,
  itemInfo,
  totalOf,
  type DeliverOrderRequest,
  type OrdersReply,
  type VillageOrder,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { ORDERS_FEEL, ORDERS_LOOK, ORDERS_TEXT } from '../constants/orders'
import { COIN_ICON, FEEL, UI_DEPTH } from '../constants/ui'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import { FriendPortraits } from '../ui/friends/FriendPortraits'
import type { CountTiming } from '../ui/kit/feel'
import { DEFAULT_FLIGHT, FlyingIcons, type FlightLook, type ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import type { NpcTalk } from './NpcTalk'
import { OrderPaper } from './OrderPaper'

/** A delivery's show: how many items and coins fly, the coins' flight, and the réis roll under it. */
interface DeliveryTiming {
  items: number
  coins: number
  coinFlight: FlightLook
  coinRoll: CountTiming
}

export interface OrderBoardParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  hud: FarmHud
  bag: BagPanel
  toast: Toast
  audio: GameAudio
  talk: NpcTalk
  /** The mural's picture in the world: the paper stands over it. */
  image: Phaser.GameObjects.Image | undefined
}

/**
 * The village order board (#194), any hour: tapping the mural asks the room for today's orders (drawn on the first
 * read after 05:00) and opens their paper. A delivery shows on the server's answer: the items fly from the Bolsa to the
 * card, the card stamps "Feito", the coins fly to the réis, the mission jingle plays and the NPC says their line. A
 * press without enough in the Bolsa is answered at once with what is missing.
 */
export class OrderBoard {
  private readonly paper: OrderPaper
  /** Items and coins fly over the paper (they land on its cards and leave from them). */
  private readonly flying: FlyingIcons
  private asking = false
  private sending = false

  constructor(private readonly parts: OrderBoardParts) {
    this.flying = new FlyingIcons(parts.scene, UI_DEPTH + ORDERS_LOOK.depth + 3)
    this.paper = new OrderPaper(
      parts.scene,
      new FriendPortraits(parts.scene),
      (index) => this.choose(index),
      (order) => orderPayFor(parts.store.doc, order.pay, parts.store.now()),
    )
    onRoomMessage<OrdersReply>(parts.room, VILLAGE_MSG.orders, (reply) => this.onOrders(reply))
  }

  get isOpen(): boolean {
    return this.paper.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.paper.owns(gameObject)
  }

  /** Asks for today's orders; the paper opens on the answer (the farmer stands by the mural). */
  open(): void {
    if (this.asking || this.paper.isOpen) return
    this.asking = true
    sendIfOpen(this.parts.room, VILLAGE_MSG.readOrders, {})
  }

  close(): void {
    if (!this.paper.isOpen) return
    this.paper.hide()
    this.parts.audio.play(SOUND.close)
  }

  /** A card's Entregar plank on the screen (scripted checks). */
  deliverCentre(index: number): ScreenPoint | undefined {
    return this.paper.deliverCentre(index)
  }

  private get orders(): readonly VillageOrder[] {
    return this.parts.store.doc.orders.list
  }

  private have = (order: VillageOrder): number => totalOf(this.parts.store.doc.inventory, order.itemId)

  private choose(index: number): void {
    const { audio } = this.parts
    const order = this.orders[index]
    if (!order || order.done || this.sending) return
    if (this.have(order) < order.qty) {
      audio.play(SOUND.denied)
      this.paper.flashShort(index)
      return
    }
    if (checkDeliverOrder(this.parts.store.doc, index) === ORDER_REFUSAL.bagFull) {
      // The order's seed would not fit (#410): the Entregar plank shakes and the Bolsa hops with its red pip.
      audio.play(SOUND.denied)
      this.paper.shakeDeliver(index)
      this.parts.bag.refuseFull()
      return
    }
    audio.play(SOUND.tap)
    this.sending = true
    sendIfOpen(this.parts.room, VILLAGE_MSG.deliverOrder, { index } satisfies DeliverOrderRequest)
  }

  private onOrders(reply: OrdersReply): void {
    const { store, audio } = this.parts
    const reading = this.asking
    this.asking = false
    this.sending = false
    const delivered = reading ? undefined : reply.delivered
    const order = delivered ? store.doc.orders.list[delivered.index] : undefined
    // The réis roll as the coins land, not when the doc arrives: set the roll before the store says it changed.
    const timing = order && delivered ? this.timing(order, delivered.reis) : undefined
    if (timing) this.parts.hud.rollNextRiseOver(timing.coinRoll)
    Object.assign(store.doc, reply.doc)
    store.changed()
    if (reading) {
      this.paper.show(this.paperAnchor(), this.parts.hud.bottom, this.orders, this.have)
      audio.play(SOUND.open)
      return
    }
    if (reply.refusal || !delivered || !order || !timing) {
      audio.play(SOUND.denied)
      this.paper.refresh(this.orders, this.have)
      return
    }
    this.celebrate(order, delivered, timing)
  }

  /** How many items and coins fly, and when the coins (which leave once the items landed) roll the réis. */
  private timing(order: VillageOrder, reis: number): DeliveryTiming {
    const items = Math.min(order.qty, ORDERS_FEEL.maxItemsFlying)
    const itemLandings = FlyingIcons.landings(items, DEFAULT_FLIGHT)
    const coins = Math.min(Math.max(1, reis), FEEL.maxCoinsFlying)
    const coinFlight = { ...DEFAULT_FLIGHT, delayMs: itemLandings.firstMs + itemLandings.spreadMs }
    const coinLandings = FlyingIcons.landings(coins, coinFlight)
    return {
      items,
      coins,
      coinFlight,
      coinRoll: { delayMs: coinLandings.firstMs, durationMs: Math.max(FEEL.countUpMs, coinLandings.spreadMs) },
    }
  }

  /** The items fly from the Bolsa to the card, which stamps; the coins fly to the réis; the jingle; the NPC's line. */
  private celebrate(
    order: VillageOrder,
    delivered: NonNullable<OrdersReply['delivered']>,
    timing: DeliveryTiming,
  ): void {
    const { hud, bag, audio, talk } = this.parts
    const { index, line, note } = delivered
    hud.showChange(delivered.reis, timing.coinRoll.delayMs)
    this.paper.refresh(this.orders, this.have)
    let itemsIn = 0
    this.flying.fly(
      order.itemId,
      bag.buttonCentre(),
      () => this.paper.itemCentre(index) ?? bag.buttonCentre(),
      timing.items,
      () => {
        itemsIn++
        audio.playInRow(SOUND.itemIn)
        if (itemsIn < timing.items) return
        this.paper.stamp(index)
        audio.play(SOUND.confirm)
      },
    )
    let coinsIn = 0
    const from = this.paper.coinCentre(index) ?? hud.coinCentre()
    this.flying.fly(
      COIN_ICON,
      from,
      () => hud.coinCentre(),
      timing.coins,
      () => {
        coinsIn++
        audio.playInRow(SOUND.coin)
        if (coinsIn < timing.coins) return
        audio.play(SOUND.mission)
        this.giveExtra(order, index)
        const npc = order.npc
        if (!isVillageNpcId(npc) || !isOrderNpc(npc)) return
        // By night the NPC sleeps and the mural holds their note; by day they say their line. Either names the seed.
        const said = (note ? ORDER_NOTES : ORDER_LINES)[npc][line]
        if (!said) return
        const seed = order.extra ? ` ${ORDERS_TEXT.extraLine(itemInfo(order.extra)?.name ?? order.extra)}` : ''
        if (note) talk.note(npc, said + seed)
        else talk.say(npc, said.replace('{item}', itemName(order.itemId)) + seed)
      },
      timing.coinFlight,
    )
  }

  /** The rare seed an order gives besides its pay (#196) flies from its card into the Bolsa, which hops. */
  private giveExtra(order: VillageOrder, index: number): void {
    const { bag, audio } = this.parts
    if (!order.extra) return
    const from = this.paper.extraCentre(index) ?? bag.buttonCentre()
    this.flying.fly(
      order.extra,
      from,
      () => bag.buttonCentre(),
      1,
      () => {
        audio.play(SOUND.itemIn)
        bag.pulseButton()
      },
    )
  }

  /** Where the paper stands: its bottom middle just above the mural's top. */
  private paperAnchor(): ScreenPoint {
    const { image, scene } = this.parts
    if (!image) return { x: scene.scale.width / 2, y: scene.scale.height / 2 }
    const camera = scene.cameras.main
    const view = camera.worldView
    const top = image.getTopCenter()
    return {
      x: (top.x! - view.x) * camera.zoom,
      y: (top.y! - view.y) * camera.zoom - ORDERS_LOOK.aboveBoard,
    }
  }
}

function itemName(itemId: string): string {
  return (itemInfo(itemId)?.name ?? itemId).toLowerCase()
}
