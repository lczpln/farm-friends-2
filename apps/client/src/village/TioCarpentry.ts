import type { Room } from '@colyseus/sdk'
import {
  shopPriceFor,
  CARPENTRY_LINES,
  houseTierOf,
  KITCHEN_TIER,
  MINUTE_MS,
  DECORATION_REFUSAL,
  finishWorks,
  decorationById,
  type BuyDecorationRequest,
  type DecorationId,
  type DecorationResultReply,
  REPAIR_ID,
  REPAIR_REFUSAL,
  REPAIRS,
  VILLAGE_MSG,
  repairRefusalNumber,
  type OrderRepairRequest,
  type RepairId,
  type RepairResultReply,
  type Vec2,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { CARPENTRY_FEEL, REPAIR_ICON } from '../constants/carpentry'
import { DECORATION_TEXT } from '../constants/decoration'
import { PaperNote } from '../ui/kit/PaperNote'
import { BAG_FULL_NOTE, BAG_LAYER, UI_DEPTH, FEEL, MONEY_FLIGHT, WOOD_SHEET } from '../constants/ui'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { FarmHud } from '../ui/FarmHud'
import { shopFeedback } from '../farm/shopFeedback'
import type { BagPanel, BagView } from '../ui/BagPanel'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import { decorationView } from './DecorationGrid'
import { houseView, repairView, COST_ICON, type CostKind } from './CarpentrySheet'
import { HouseModel } from './HouseModel'
import type { NpcTalk } from './NpcTalk'
import { WorkOrder } from './WorkOrder'

export interface TioCarpentryParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  hud: FarmHud
  bag: BagPanel
  audio: GameAudio
  flying: FlyingIcons
  talk: NpcTalk
  /** The réis pill's coin on the screen: paid coins leave from there. */
  coinsOnScreen: () => ScreenPoint
  /** His head on the screen: what is paid with no sheet open goes into his hands. */
  tioOnScreen: () => ScreenPoint
  isConnectionDown: () => boolean
  /** The view glides so Tio stands above the sheet... */
  frameTio: () => void
  /** ...and back to the farmer when it closes for good. */
  unframe: () => void
  /** Where Tio walks off to, out of the village towards the farm (tiles), from where he stands. */
  pathOut: () => Vec2[]
  /** He walks it, only for this player, then is gone for the visit. */
  sendTioAway: (path: Vec2[]) => void
}

/** What flies for a paid cost: réis from the HUD's pill, wood and stone out of the Bolsa. */
const PAID_KINDS: readonly CostKind[] = ['reis', 'wood', 'stone', 'bars']
/** One panel hosts his trades: works, the farmhouse (#201) and decorations. Orders end with Tio leaving the village. */
export class TioCarpentry {
  private readonly model: HouseModel
  private readonly works: BagView
  private readonly house: BagView
  private readonly decorations: BagView
  /** The tabs, in their order. */
  private readonly views: readonly BagView[]
  private orderFrom?: ScreenPoint
  private readonly notice: PaperNote
  private readonly workOrder: WorkOrder
  private purchaseFrom?: ScreenPoint
  private minute?: number
  private busy = false
  private framed = false
  /** From the server's yes until Tio sets off: he is still here to take the pay and say his line. */
  private isTakingJob = false

  constructor(private readonly parts: TioCarpentryParts) {
    const { scene, room, bag, store } = parts
    this.notice = new PaperNote(scene, false, UI_DEPTH + BAG_LAYER.flyingIcon)
    const now = () => store.now()
    const order = (repair: RepairId, at: ScreenPoint) => this.order(repair, at)
    this.workOrder = new WorkOrder({
      ...parts,
      notice: this.notice,
      closeSheet: () => this.close(),
      keepTio: () => (this.isTakingJob = true),
      takeJob: (paid, target, line) => this.takeJob(paid, target ?? parts.tioOnScreen(), line),
    })
    this.works = repairView(store.doc, now, order, (what, at) => {
      if (!this.busy) this.workOrder.start(what, at)
    })
    this.model = new HouseModel(scene, parts.audio, () => houseTierOf(store.doc) >= KITCHEN_TIER)
    this.house = houseView(store.doc, now, this.model, order)
    this.decorations = decorationView(store.doc, now, (id, qty, cell) => this.buy(id, qty, cell))
    this.views = [this.works, this.house, this.decorations]
    const watch = () => {
      if (this.framed && !this.views.some((view) => bag.isShowing(view))) this.closed()
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, watch)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, watch))
    onRoomMessage<DecorationResultReply>(room, VILLAGE_MSG.decorationResult, (reply) => this.onPurchase(reply))
    onRoomMessage<RepairResultReply>(room, VILLAGE_MSG.repairResult, (reply) => this.onResult(reply))
  }

  /** Whether Tio, on this player's job by now, is still in the village to be seen off. */
  get keepsTio(): boolean {
    return this.isTakingJob
  }

  /** The owner is choosing a place on the farm: the village waits. */
  get isShowingFarm(): boolean {
    return this.workOrder.isShowingFarm
  }

  /** Scripted checks: the work in hand over the farm. */
  get placePreview() {
    return this.workOrder.preview
  }

  update(): void {
    this.workOrder.update()
  }

  plankCentre(repair: RepairId): ScreenPoint | undefined {
    const { bag } = this.parts
    const isOffered =
      repair === REPAIR_ID.casa
        ? bag.isShowing(this.house)
        : bag.isShowing(this.works) && bag.selectedEntry()?.itemId === REPAIR_ICON[repair]
    return isOffered ? (bag.actionCentre() ?? undefined) : undefined
  }

  /** Keep the finish time and seasonal catalogue current without disturbing a held selector. */
  refresh(now: number): void {
    if (!this.framed) return
    const minute = Math.floor(now / MINUTE_MS)
    if (minute === this.minute) return
    this.minute = minute
    this.parts.bag.refresh()
  }

  open(): void {
    // Tio is back as his job ends: the server has finished it too, this only mirrors it.
    finishWorks(this.parts.store.doc, this.parts.store.now())
    this.minute = Math.floor(this.parts.store.now() / MINUTE_MS)
    this.parts.bag.open(this.views)
    this.framed = true
    this.parts.frameTio()
  }

  decorationPoint(target: 'tab' | 'buy'): ScreenPoint | undefined {
    const { bag } = this.parts
    if (!this.views.some((view) => bag.isShowing(view))) return
    if (target === 'tab') return bag.tabCentre(this.views.indexOf(this.decorations)) ?? undefined
    return (bag.isShowing(this.decorations) ? bag.actionCentre() : undefined) ?? undefined
  }

  private buy(id: DecorationId, qty: number, from: ScreenPoint): void {
    if (this.busy || this.workOrder.isBusy) return
    this.purchaseFrom = from
    this.busy = sendIfOpen(this.parts.room, VILLAGE_MSG.buyDecoration, { id, qty } satisfies BuyDecorationRequest)
    if (this.busy) this.parts.bag.awaitTrade()
  }

  private onPurchase(reply: DecorationResultReply): void {
    this.busy = false
    const { bag, store, audio, talk } = this.parts
    const from = this.purchaseFrom
    this.purchaseFrom = undefined
    Object.assign(store.doc, reply.doc)
    const refusal = reply.refusal
    if (!refusal)
      shopFeedback(
        this.parts,
        bag.isShowing(this.decorations) ? from : undefined,
        reply.id,
        shopPriceFor(store.doc, decorationById(reply.id).reis, store.now(), reply.qty),
        true,
      )
    store.changed()
    bag.refresh()
    if (!refusal) return
    bag.tradeRefused()
    audio.play(SOUND.denied)
    if (
      refusal === DECORATION_REFUSAL.bagFull ||
      refusal === DECORATION_REFUSAL.season ||
      refusal === DECORATION_REFUSAL.fairOnly
    ) {
      const full = refusal === DECORATION_REFUSAL.bagFull
      if (full) bag.refuseFull()
      const text = full
        ? BAG_FULL_NOTE.text
        : refusal === DECORATION_REFUSAL.season
          ? DECORATION_TEXT.season
          : DECORATION_TEXT.fair
      const button = this.decorationPoint('buy') ?? bag.buttonCentre()
      this.notice.show(
        text,
        full ? BAG_FULL_NOTE.icon : reply.id,
        { x: button.x, y: button.y - FEEL.toastHeight * 2 },
        BAG_FULL_NOTE.holdMs,
      )
      return
    }
    if (refusal === DECORATION_REFUSAL.quantity || refusal === DECORATION_REFUSAL.notForSale) return
    if (refusal === DECORATION_REFUSAL.away) this.close()
    talk.say('cedinho', CARPENTRY_LINES.refusals[refusal].replace('{n}', String(decorationById(reply.id).nivel)))
  }

  private order(repair: RepairId, cell: ScreenPoint): void {
    if (this.busy || this.workOrder.isBusy) return
    this.orderFrom = cell
    this.busy = sendIfOpen(this.parts.room, VILLAGE_MSG.orderRepair, { repair } satisfies OrderRepairRequest)
    if (this.busy) this.parts.bag.awaitTrade()
  }

  private onResult(reply: RepairResultReply): void {
    const { store, audio, talk } = this.parts
    this.busy = false
    // Where the costs sit and what they were, read before the doc moves on.
    const level = (store.doc.repairs[reply.repair] ?? 0) + 1
    const paid = REPAIRS[reply.repair][level - 1]
    const target = this.orderFrom
    this.orderFrom = undefined
    if (reply.refusal) {
      const number = repairRefusalNumber(store.doc, reply.repair, reply.refusal)
      Object.assign(store.doc, reply.doc)
      store.changed()
      this.parts.bag.tradeRefused()
      this.parts.bag.refresh()
      audio.play(SOUND.denied)
      talk.say('cedinho', CARPENTRY_LINES.refusals[reply.refusal].replace('{n}', String(number ?? '')))
      if (reply.refusal === REPAIR_REFUSAL.away) this.close()
      return
    }
    this.isTakingJob = true
    Object.assign(store.doc, reply.doc)
    store.changed()
    const { reis = 0, wood = 0, stone = 0, copperBars: bars = 0 } = paid ?? {}
    this.takeJob({ reis, wood, stone, bars }, target, reply.line)
  }

  /** Every job is taken the same way: the pay flies, the sheet closes if one is open, he says his line and sets off. */
  private takeJob(paid: Record<CostKind, number>, target?: ScreenPoint, drawn = 0): void {
    const { scene, audio, talk, hud } = this.parts
    if (paid.reis) hud.showChange(-paid.reis)
    this.payInto(paid, target, () => {
      scene.time.delayedCall(CARPENTRY_FEEL.closeAfterMs, () => {
        this.close()
        audio.play(SOUND.buy)
        const line = CARPENTRY_LINES.taken[drawn] ?? CARPENTRY_LINES.taken[0]!
        // Once the sheet has dropped out: his words never lie over it.
        scene.time.delayedCall(WOOD_SHEET.motion.closeMs, () => {
          if (talk.isOpen) this.seeOff()
          else talk.say('cedinho', line, () => this.seeOff())
        })
      })
    })
  }

  private seeOff(): void {
    this.parts.sendTioAway(this.parts.pathOut())
    this.isTakingJob = false
  }

  /** The paid réis fly from the HUD's pill and the materials out of the Bolsa, into the selected repair. */
  private payInto(amounts: Record<CostKind, number>, target: ScreenPoint | undefined, done: () => void): void {
    const { flying, audio, bag, coinsOnScreen } = this.parts
    if (!target) return done()
    const flights = PAID_KINDS.filter((kind) => amounts[kind] > 0)
    let waiting = flights.length
    if (waiting === 0) return done()
    for (const kind of flights) {
      const count =
        kind === 'reis'
          ? Math.min(FEEL.maxCoinsFlying, Math.max(1, Math.round(amounts.reis / 1_000)))
          : Math.min(CARPENTRY_FEEL.maxMaterialsFlying, Math.max(1, Math.round(amounts[kind] / 10)))
      const from = kind === 'reis' ? coinsOnScreen() : bag.buttonMouth()
      let landed = 0
      flying.fly(
        COST_ICON[kind],
        from,
        () => target,
        count,
        () => {
          landed++
          audio.playInRow(kind === 'reis' ? SOUND.coin : SOUND.tap)
          if (bag.isShowing(this.house)) this.model.knock()
          if (landed < count) return
          waiting--
          if (waiting === 0) done()
        },
        MONEY_FLIGHT,
      )
    }
  }

  close(): void {
    if (this.views.some((view) => this.parts.bag.isShowing(view))) this.parts.bag.close()
  }

  /** The sheet is gone (closed here, or by its X or the dim): the view goes back to the farmer. */
  private closed(): void {
    if (this.framed) {
      this.framed = false
      this.parts.unframe()
    }
  }
}
