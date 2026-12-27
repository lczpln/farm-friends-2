import type { Room } from '@colyseus/sdk'
import { CROPS, cropOfSeed } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { BAG_TAB_ICON } from '../constants/ui'
import { STALL_TEXT } from '../constants/village'
import { buyDeal, saleDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import { seedHint, SHOP_TEXT } from '../constants/shop'
import { outgoingEntries, gearLock, lockedAction } from '../farm/bagViews'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel, BagView } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import type { Toast } from '../ui/kit/Toast'
import type { StallTrade } from './StallTrade'

export interface LurdinhaStallParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  bag: BagPanel
  hud: FarmHud
  toast: Toast
  audio: GameAudio
}

/** Both actions at the stall open the same two tabs. The server checks time and presence at the post. */
export class LurdinhaStall {
  private readonly views: readonly [BagView, BagView]

  constructor(private readonly trade: StallTrade) {
    const { store } = trade.parts
    this.views = [
      {
        shop: true,
        heading: SHOP_TEXT.stall,
        tabIcon: BAG_TAB_ICON.seeds,
        title: () => STALL_TEXT.seedsTab,
        emptyTitle: STALL_TEXT.emptySeeds,
        entries: () =>
          CROPS.map((crop) => ({
            itemId: crop.seedId,
            quality: 0,
            qty: 0,
            label: '',
            ...levelLock(crop.unlockLevel > store.doc.progress.level, seedHint(crop.id)),
          })),
        nameOf: (entry) => cropOfSeed(entry.itemId)?.name,
        cropOfSeed,
        dealOf: (entry, qty) => buyDeal(store.doc, cropOfSeed(entry.itemId)!.seedPrice, store.now(), qty),
        actionOf: (entry) => trade.buy(this.views[0], entry.itemId),
      },
      {
        shop: true,
        heading: SHOP_TEXT.sale,
        tabIcon: BAG_TAB_ICON.toShip,
        title: () => STALL_TEXT.sellTab,
        emptyTitle: STALL_TEXT.emptySell,
        entries: () => outgoingEntries(store.doc, true),
        descriptionOf: ({ itemId }) => gearLock(store.doc, itemId)?.toUpperCase(),
        dealOf: (entry) => saleDeal(store.doc, entry, store.now()),
        actionOf: ({ itemId, quality, qty: max }) =>
          lockedAction(store.doc, itemId) ?? {
            label: SHOP_TEXT.sell,
            max,
            startMax: true,
            run: (qty, centre) => trade.sell(this.views[1], centre, { items: [{ itemId, quality, qty }] }),
          },
      },
    ]
  }

  openSeeds(): void {
    this.trade.parts.bag.open(this.views)
  }
  openSell(): void {
    this.trade.parts.bag.open(this.views, 1)
  }
}
