import {
  checkHenPurchase,
  HEN_UNLOCK_LEVEL,
  type HenRefusal,
  FARM_REFUSAL,
  HEN_PRICE,
  HEN_SOLD_LINE,
  VILLAGE_MSG,
  type HenResultReply,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { LOADING_HEN } from '../constants/entry'
import { SHOP_TEXT } from '../constants/shop'
import { STALL_TEXT } from '../constants/village'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { levelLock } from '../ui/bag/shopModel'
import { formatReis } from '../ui/formatReis'
import type { BagView } from '../ui/BagPanel'
import { showShopPayment } from '../ui/kit/ShopExchange'
import type { LurdinhaStallParts } from './LurdinhaStall'
import type { NpcTalk } from './NpcTalk'

/** A single live hen goes straight to the coop. The server checks space at the instant of purchase. */
export class PatriciaShop {
  private readonly view: BagView
  private pending = false

  constructor(
    private readonly parts: LurdinhaStallParts,
    private readonly talk: NpcTalk,
  ) {
    const { room, store } = parts
    this.view = {
      shop: true,
      tabIcon: 'desbloqueio-galinheiro',
      title: () => 'Animais',
      heading: 'Banca da Patricia',
      emptyTitle: 'Sem animais',
      entries: () => [
        {
          itemId: 'galinha',
          ...levelLock(store.doc.progress.level < HEN_UNLOCK_LEVEL, 'Gosta de milho'),
          qty: 0,
          quality: 0,
          label: '',
          artwork: { texture: LOADING_HEN.textureKey, frame: 'idle-right 0' },
        },
      ],
      nameOf: () => 'Galinha',
      dealOf: () => ({ kind: 'price', qty: 1, unit: HEN_PRICE }),
      actionOf: () => {
        const refusal = checkHenPurchase(store.doc)
        if (refusal) {
          return {
            label: this.refusalText(refusal),
            disabled: true,
            locked: refusal !== FARM_REFUSAL.notEnoughMoney,
            onDisabled: () => this.explain(refusal),
          }
        }
        return {
          label: SHOP_TEXT.buy,
          run: () => {
            if (!this.pending) this.pending = sendIfOpen(room, VILLAGE_MSG.buyHen, {})
          },
        }
      },
      descriptionOf: () =>
        store.doc.coop.size
          ? `GALINHEIRO ${store.doc.coop.hens.length} DE ${store.doc.coop.size}`
          : 'PRECISA DE GALINHEIRO',
    }
    onRoomMessage<HenResultReply>(room, VILLAGE_MSG.henResult, (reply) => this.result(reply))
  }

  open() {
    this.parts.bag.open([this.view])
  }

  private refusalText(refusal: HenRefusal): string {
    switch (refusal) {
      case FARM_REFUSAL.locked:
        return SHOP_TEXT.level(HEN_UNLOCK_LEVEL)
      case 'no-coop':
        return 'Construa o galinheiro'
      case 'coop-full':
        return 'Galinheiro cheio'
      case FARM_REFUSAL.stallClosed:
        return STALL_TEXT.closed
      case FARM_REFUSAL.notEnoughMoney:
        return SHOP_TEXT.missing(formatReis(HEN_PRICE - this.parts.store.doc.wallet.reis))
    }
  }

  private explain(refusal: HenRefusal) {
    const { bag, toast } = this.parts
    if (refusal === FARM_REFUSAL.notEnoughMoney) bag.blinkFooterPrice()
    if (refusal === 'no-coop') toast.show('Você ainda não tem galinheiro')
    else if (refusal === 'coop-full') toast.show('Seu galinheiro está cheio')
    else toast.show(this.refusalText(refusal))
  }

  private result({ doc, refusal }: HenResultReply) {
    const { bag, store, hud, scene, audio } = this.parts
    this.pending = false
    Object.assign(store.doc, doc)
    store.changed()
    if (!bag.isShowing(this.view)) return
    if (refusal) {
      audio.play(SOUND.denied)
      if (refusal === FARM_REFUSAL.stallClosed) bag.close()
      else bag.refresh()
      this.explain(refusal)
      return
    }
    bag.close()
    showShopPayment(scene, HEN_PRICE, hud.coinCentre().x)
    hud.pulseCoin()
    audio.play(SOUND.buy)
    this.talk.say('patricia', HEN_SOLD_LINE)
  }
}
