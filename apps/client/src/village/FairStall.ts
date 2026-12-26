import { PIECES_ATLAS_KEY } from '../constants/assets'
import { formatReis } from '../ui/formatReis'
import { COIN_ICON } from '../constants/ui'
import { SHOP_TEXT } from '../constants/shop'
import Phaser from 'phaser'
import {
  brazilDay,
  ORCHARD,
  treeForSapling,
  FARM_REFUSAL,
  type SaplingResultReply,
  decorationById,
  DECORATION_REFUSAL,
  fairPieceOf,
  isStallOpenAt,
  shopPriceFor,
  VILLAGE_MSG,
  type DecorationResultReply,
  type BuyDecorationRequest,
  type DecorationId,
  type MapPiece,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { MYSTERY_COLOUR } from '../constants/shop'
import { STALL_TEXT } from '../constants/village'
import { DECORATION_TEXT, DECORATION_TAB, FAIR_DISPLAY as look } from '../constants/decoration'
import { buyAction } from '../farm/shopActions'
import { shopFeedback } from '../farm/shopFeedback'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { BagPoint, BagView } from '../ui/BagPanel'
import { dealTotal } from '../ui/bag/footerDeal'
import { buyDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import { iconFrame } from '../ui/icons'
import { PaperTag } from '../ui/PaperTag'
import type { LurdinhaStallParts } from './LurdinhaStall'

/** The open village sells a single rotating offer. The server checks the week again at purchase. */
export class FairStall {
  private readonly tag: PaperTag
  private readonly sign: Phaser.GameObjects.NineSlice
  private readonly icon: Phaser.GameObjects.Image
  private readonly lock: Phaser.GameObjects.Image
  private readonly view: BagView
  private readonly saplings: BagView
  private pending?: BagPoint
  private wasOpen?: boolean
  private day?: number
  private level?: number
  private current?: DecorationId
  constructor(
    private readonly parts: LurdinhaStallParts,
    private readonly image: Phaser.GameObjects.Image,
    readonly piece: MapPiece,
  ) {
    const { scene, store, room } = parts
    image.setInteractive({ pixelPerfect: true })
    this.tag = new PaperTag(scene, look.tag, DEPTH.names, look.padX, look.padY)
    this.sign = this.tag.makeInteractive()
    this.tag.placeFoot(image.x, image.getTopCenter().y - look.gap)
    this.icon = scene.add
      .image(image.x + look.icon.x, image.y + look.icon.y, ICONS_KEY)
      .setDepth(image.depth + 1)
      .setInteractive()
    this.lock = scene.add
      .image(this.icon.x + look.lock.x, this.icon.y + look.lock.y, ICONS_KEY, iconFrame(scene, 'cadeado'))
      .setScale(look.lock.scale)
      .setDepth(image.depth + 2)
    const offer = () => fairPieceOf(store.now())
    this.view = {
      shop: true,
      featured: true,
      tabIcon: DECORATION_TAB.iconId,
      title: () => DECORATION_TAB.title,
      get heading() {
        return look.heading(offer().nivel)
      },
      emptyTitle: look.title,
      entries: () => {
        const piece = offer()
        return [
          {
            itemId: piece.id,
            quality: 0,
            qty: 0,
            label: '',
            ...levelLock(store.doc.progress.level < piece.nivel, look.hint),
          },
        ]
      },
      descriptionOf: () => DECORATION_TEXT.fair.toUpperCase(),
      dealOf: (_, qty) => buyDeal(store.doc, offer().reis, store.now(), qty),
      actionOf: (entry) => {
        const piece = decorationById(entry.itemId as DecorationId)
        return buyAction(
          store.doc,
          piece.id,
          (qty) => shopPriceFor(store.doc, piece.reis, store.now(), qty),
          piece.nivel,
          (qty, centre) => {
            if (
              !this.pending &&
              sendIfOpen(room, VILLAGE_MSG.buyFairPiece, { id: piece.id, qty } satisfies BuyDecorationRequest)
            ) {
              this.pending = centre
              this.parts.bag.awaitTrade()
            }
          },
        )
      },
    }
    this.saplings = {
      shop: true,
      tabIcon: 'muda-arvore',
      title: () => 'Mudas',
      heading: 'Mudas frutíferas',
      emptyTitle: 'Sem mudas',
      entries: () =>
        ORCHARD.map((t) => {
          const frame = scene.textures.getFrame(PIECES_ATLAS_KEY, t.tree)
          return {
            itemId: t.sapling,
            quality: 0,
            qty: 1,
            label: '',
            previewFrame: t.tree,
            artwork: { texture: PIECES_ATLAS_KEY, frame: t.tree, scale: 31 / Math.max(frame.width, frame.height) },
            ...levelLock(store.doc.progress.level < t.level, SHOP_TEXT.level(t.level)),
          }
        }),
      dealOf: (e) => buyDeal(store.doc, treeForSapling(e.itemId)!.fair, store.now()),
      detailsOf: (e) => {
        const t = treeForSapling(e.itemId)!
        const deal = buyDeal(store.doc, t.fair, store.now())
        return [
          [{ icon: t.fruit }, 'Produz ' + t.name.toLowerCase()],
          ...(deal.perk ? [[{ struck: formatReis(t.fair) }]] : []),
          [{ icon: COIN_ICON }, formatReis(dealTotal(deal))],
        ]
      },
      actionOf: (e) => {
        const t = treeForSapling(e.itemId)!
        const buy = buyAction(
          store.doc,
          t.sapling,
          (qty) => shopPriceFor(store.doc, t.fair, store.now(), qty),
          t.level,
          (_, centre) => {
            if (!this.pending && sendIfOpen(room, VILLAGE_MSG.buySapling, { id: t.sapling })) {
              this.pending = centre
              this.parts.bag.awaitTrade()
            }
          },
          1,
        )
        return buy.disabled ? buy : { label: 'Comprar muda', run: buy.run }
      },
    }
    onRoomMessage<SaplingResultReply>(room, VILLAGE_MSG.saplingResult, (reply) => {
      const { bag, audio, toast } = this.parts
      const cell = this.pending
      this.pending = undefined
      Object.assign(store.doc, reply.doc)
      if (!reply.refusal)
        shopFeedback(
          this.parts,
          bag.isShowing(this.saplings) ? cell : undefined,
          reply.id,
          shopPriceFor(store.doc, treeForSapling(reply.id)!.fair, reply.serverTime),
          true,
        )
      store.changed()
      bag.refresh()
      if (!reply.refusal) return
      bag.tradeRefused()
      audio.play(SOUND.denied)
      if (reply.refusal === FARM_REFUSAL.bagFull) bag.refuseFull()
      else if (reply.refusal === FARM_REFUSAL.notEnoughMoney) bag.blinkFooterPrice()
      else toast.show(STALL_TEXT.closed)
    })
    onRoomMessage<DecorationResultReply>(room, VILLAGE_MSG.fairResult, (reply) => {
      const { bag, toast, audio } = this.parts
      const cell = this.pending
      this.pending = undefined
      Object.assign(store.doc, reply.doc)
      if (!reply.refusal)
        shopFeedback(
          this.parts,
          bag.isShowing(this.view) ? cell : undefined,
          reply.id,
          shopPriceFor(store.doc, decorationById(reply.id).reis, store.now(), reply.qty),
          true,
        )
      store.changed()
      bag.refresh()
      if (!reply.refusal) return
      bag.tradeRefused()
      audio.play(SOUND.denied)
      if (reply.refusal === DECORATION_REFUSAL.bagFull) bag.refuseFull()
      else if (reply.refusal === DECORATION_REFUSAL.coins) bag.blinkFooterPrice()
      else {
        bag.close()
        toast.show(reply.refusal === DECORATION_REFUSAL.season ? look.changed : STALL_TEXT.closed)
      }
    })
    this.update()
  }
  owns(over: readonly Phaser.GameObjects.GameObject[]) {
    return over.includes(this.image) || over.includes(this.sign) || over.includes(this.icon)
  }
  open() {
    if (isStallOpenAt(this.parts.store.now())) this.parts.bag.open([this.view, this.saplings])
    else this.parts.toast.show(STALL_TEXT.closed)
  }
  update() {
    const { store, scene, bag } = this.parts
    const now = store.now()
    const open = isStallOpenAt(now)
    if (this.wasOpen && !open && (bag.isShowing(this.view) || bag.isShowing(this.saplings))) {
      bag.close()
      this.parts.toast.show(STALL_TEXT.closed)
    }
    this.wasOpen = open
    const day = brazilDay(now)
    const level = store.doc.progress.level
    if (day === this.day && level === this.level) return
    this.day = day
    this.level = level
    const piece = fairPieceOf(now)
    const locked = level < piece.nivel
    this.icon.setFrame(iconFrame(scene, piece.id))
    if (locked) this.icon.setTintMode(Phaser.TintModes.FILL).setTint(MYSTERY_COLOUR)
    else this.icon.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
    this.lock.setVisible(locked)
    this.tag.setAlpha(1)
    if (this.current && this.current !== piece.id) {
      const { puff: feel } = look
      for (const dx of feel.offsets) {
        const puff = scene.add
          .circle(this.icon.x + dx, this.icon.y, feel.radius, feel.color, feel.alpha)
          .setDepth(this.icon.depth + 3)
        scene.tweens.add({
          targets: puff,
          y: puff.y - feel.rise,
          scale: feel.scale,
          alpha: 0,
          duration: feel.duration,
          onComplete: () => puff.destroy(),
        })
      }
    }
    this.current = piece.id
    if (bag.isShowing(this.view) || bag.isShowing(this.saplings)) bag.refresh()
  }
}
