import Phaser from 'phaser'
import {
  FISHING_SHOP,
  MAX_BAIT_QTY,
  VILLAGE_MSG,
  countOf,
  equippedRodId,
  ownsRod,
  type BuyFishingGearRequest,
  type EquipFishingGearRequest,
  type FishingGearReply,
  type PlayerDoc,
} from '@ff2/shared'
import { ANA_SHOP } from '../constants/anaShop'
import { SOUND } from '../constants/audio'
import { levelLock } from '../ui/bag/shopModel'
import { fishingHint, SHOP_TEXT } from '../constants/shop'
import { buyAction } from '../farm/shopActions'
import { shopFeedback } from '../farm/shopFeedback'
import { equipMessage } from '../farm/bagViews'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { BagPoint, BagView } from '../ui/BagPanel'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { formatReis } from '../ui/formatReis'
import type { LurdinhaStallParts } from './LurdinhaStall'
import { npcLine } from './npcLine'

const offer = (id: string) => FISHING_SHOP.find((row) => row.itemId === id)!

/** The room checks Ana's position and opening hours. Equipping from the Bolsa is independent of her schedule. */
export class AnaShop {
  private readonly views: readonly [BagView, BagView]
  private pending?: BagPoint | 'equip'
  private framed = false
  constructor(private readonly parts: LurdinhaStallParts & { frame(): void; unframe(): void }) {
    this.views = [this.view('rod'), this.view('bait')]
    const { scene } = parts
    const watch = () => {
      if (!this.framed || this.views.some((view) => parts.bag.isShowing(view))) return
      this.framed = false
      parts.unframe()
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, watch)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, watch))
    onRoomMessage<FishingGearReply>(parts.room, VILLAGE_MSG.fishingGearResult, (reply) => this.result(reply))
  }

  open() {
    this.parts.bag.open(this.views)
    this.framed = true
    this.parts.frame()
  }

  firstCan(doc: PlayerDoc, head?: BagPoint) {
    const { scene, store, bag, toast } = this.parts
    Object.assign(store.doc, doc)
    store.changed()
    const land = () => {
      bag.pulseButton()
      toast.show(ANA_SHOP.present, ANA_SHOP.can)
    }
    if (head) new FlyingIcons(scene).fly(ANA_SHOP.can, head, () => bag.buttonMouth(), 1, land)
    else land()
  }

  equip(itemId: string) {
    if (
      !this.pending &&
      sendIfOpen(this.parts.room, VILLAGE_MSG.equipFishingGear, { itemId } satisfies EquipFishingGearRequest)
    )
      this.pending = 'equip'
  }

  private view(kind: 'rod' | 'bait'): BagView {
    const { store, room } = this.parts
    const list = FISHING_SHOP.filter((row) => row.kind === kind)
    const rods = kind === 'rod'
    const title = rods ? ANA_SHOP.rods : ANA_SHOP.baits
    return {
      shop: true,
      heading: ANA_SHOP.title,
      tabIcon: list[0]!.itemId,
      title: () => title,
      emptyTitle: title,
      entries: () =>
        list.map(({ itemId, nivel }) => {
          const owned = ownsRod(store.doc, itemId)
          const qty = rods ? Number(owned) : countOf(store.doc.inventory, itemId)
          return {
            itemId,
            quality: 0,
            qty,
            label: qty ? String(qty) : '',
            ...levelLock(!owned && store.doc.progress.level < nivel, fishingHint(itemId)),
          }
        }),
      descriptionOf: ({ itemId }) => ANA_SHOP.tip[itemId]?.toUpperCase(),
      dealOf: ({ itemId }) =>
        ownsRod(store.doc, itemId)
          ? { kind: 'note', words: ANA_SHOP.owned }
          : { kind: 'price', qty: 1, unit: offer(itemId).price },
      actionOf: ({ itemId }) => {
        if (ownsRod(store.doc, itemId))
          return { label: itemId === equippedRodId(store.doc) ? ANA_SHOP.hand : ANA_SHOP.owned, disabled: true }
        const { price, nivel } = offer(itemId)
        const action = buyAction(
          store.doc,
          itemId,
          price,
          nivel,
          (qty, centre) => {
            if (
              !this.pending &&
              sendIfOpen(room, VILLAGE_MSG.buyFishingGear, { itemId, qty } satisfies BuyFishingGearRequest)
            )
              this.pending = centre
          },
          rods ? 1 : MAX_BAIT_QTY,
        )
        if (rods) delete action.max
        return action
      },
    }
  }

  private result(reply: FishingGearReply) {
    const { bag, toast, audio, store } = this.parts
    const { refusal, itemId, qty, action } = reply
    const pending = this.pending
    this.pending = undefined
    Object.assign(store.doc, reply.doc)
    if (refusal) {
      audio.play(SOUND.denied)
      if (refusal === 'away') {
        bag.close()
        toast.show(ANA_SHOP.away)
      } else if (refusal === 'full') bag.refuseFull()
      else if (refusal === 'funds') {
        bag.blinkFooterPrice()
        toast.show(SHOP_TEXT.missing(formatReis(offer(itemId).price * qty - store.doc.wallet.reis)))
      } else toast.show(ANA_SHOP.unavailable)
    } else if (action === 'equip') {
      audio.play(SOUND.toolTaken)
      toast.showAbove(bag.isOpen ? bag.sheetTop : Infinity, equipMessage(store.doc, itemId), itemId)
    } else if (pending && pending !== 'equip' && bag.isShowing(this.views[offer(itemId).kind === 'rod' ? 0 : 1])) {
      shopFeedback(this.parts, pending, itemId, offer(itemId).price * qty, true)
      const line = ANA_SHOP.lines[itemId]
      if (line) toast.showAbove(bag.sheetTop, npcLine(line, store.doc.look.body), itemId)
    }
    store.changed()
    bag.refresh()
  }
}
