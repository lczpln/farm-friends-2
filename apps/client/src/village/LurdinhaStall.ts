import type { Room } from '@colyseus/sdk'
import {
  CROPS,
  FARM_REFUSAL,
  VILLAGE_MSG,
  cropOfSeed,
  stallUnitPrice,
  type StallBuyRequest,
  type StallResultReply,
  type StallSellRequest,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { BAG_TAB_ICON, COIN_ICON, FEEL } from '../constants/ui'
import { STALL_FEEL, STALL_TEXT } from '../constants/village'
import { isSellable, stackEntries } from '../farm/bagViews'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import { DEFAULT_FLIGHT, FlyingIcons, type ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'

export interface LurdinhaStallParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  bag: BagPanel
  hud: FarmHud
  toast: Toast
  audio: GameAudio
  flying: FlyingIcons
  /** Screen coordinates of Tia Lurdinha's head (where traded items and coins fly to/from). */
  lurdinhaHead: () => ScreenPoint | undefined
}

/**
 * Tia Lurdinha's stall in Vila do Sino (#134): sells harvests on the spot at 50% of Danilo's price and sells seeds
 * by day (05:00-19:00 Brasília). Reuses BagPanel/BagSheet with one tab per mode and plays the coin/item flight
 * feedback on the server's answer.
 */
export class LurdinhaStall {
  private lastTapCentre: ScreenPoint | undefined

  constructor(private readonly parts: LurdinhaStallParts) {
    onRoomMessage<StallResultReply>(parts.room, VILLAGE_MSG.stallResult, (reply) => this.onResult(reply))
  }

  /** Opens the 'Banca' tab: sellable items at half Danilo's price, tap to select and tap again to sell the stack. */
  openSell(): void {
    const { store, bag } = this.parts
    const view: BagView = {
      tabIcon: BAG_TAB_ICON.toShip,
      title: () => STALL_TEXT.sellTab,
      emptyTitle: STALL_TEXT.emptySell,
      entries: () => stackEntries(store.doc.inventory.filter(isSellable)),
      dealOf: (entry) => ({ kind: 'price', qty: entry.qty, unit: stallUnitPrice(entry) }),
      selectToAct: true,
      onTap: (entry, centre) => this.sendSell(entry, centre),
    }
    bag.open([view])
  }

  /** Opens the 'Sementes' tab: unlocked seeds at village price, tap to select, tap again for 1, long press for 10. */
  openSeeds(): void {
    const { store, bag } = this.parts
    const view: BagView = {
      tabIcon: BAG_TAB_ICON.seeds,
      title: () => STALL_TEXT.seedsTab,
      emptyTitle: STALL_TEXT.emptySeeds,
      entries: () =>
        CROPS.filter((crop) => crop.unlockLevel <= store.doc.progress.level).map((crop) => ({
          itemId: crop.seedId,
          quality: 0,
          qty: 0,
          // No price in the corner (it read as a count, #350): the footer says it.
          label: '',
        })),
      nameOf: (entry) => cropOfSeed(entry.itemId)?.name,
      dealOf: (entry) => ({ kind: 'price', qty: 1, unit: cropOfSeed(entry.itemId)?.seedPrice ?? 0 }),
      longPressQty: () => STALL_FEEL.bulkBuyQty,
      selectToAct: true,
      onTap: (entry, centre) => this.sendBuy(entry.itemId, 1, centre),
      onLongPress: (entry, centre) => this.sendBuy(entry.itemId, STALL_FEEL.bulkBuyQty, centre),
    }
    bag.open([view])
  }

  private sendSell(entry: BagEntry, centre: ScreenPoint): void {
    this.lastTapCentre = centre
    const request: StallSellRequest = {
      items: [{ itemId: entry.itemId, qty: entry.qty, quality: entry.quality }],
    }
    sendIfOpen(this.parts.room, VILLAGE_MSG.stallSell, request)
  }

  private sendBuy(seedId: string, qty: number, centre: ScreenPoint): void {
    const crop = cropOfSeed(seedId)
    if (!crop) return
    const cost = crop.seedPrice * qty
    const have = this.parts.store.doc.wallet.reis
    if (have < cost) {
      this.onNotEnoughMoney(cost - have)
      return
    }
    this.lastTapCentre = centre
    const request: StallBuyRequest = { seedId, qty }
    sendIfOpen(this.parts.room, VILLAGE_MSG.stallBuy, request)
  }

  private onNotEnoughMoney(shortBy: number): void {
    this.parts.bag.dropPack()
    this.parts.bag.blinkFooterPrice()
    this.parts.audio.play(SOUND.denied)
    this.parts.toast.show(STALL_TEXT.missingReis(shortBy))
  }

  private onResult(reply: StallResultReply): void {
    const { store, bag, hud, toast, audio, flying } = this.parts
    Object.assign(store.doc, reply.doc)
    if (reply.refusal) {
      bag.dropPack()
      store.changed()
      bag.refresh()
      if (reply.refusal === FARM_REFUSAL.stallClosed) {
        bag.close()
        audio.play(SOUND.denied)
        toast.show(STALL_TEXT.closed)
      } else if (reply.refusal === FARM_REFUSAL.notEnoughMoney && reply.itemId && reply.qty) {
        const cost = (cropOfSeed(reply.itemId)?.seedPrice ?? 0) * reply.qty
        this.onNotEnoughMoney(Math.max(1, cost - store.doc.wallet.reis))
      } else {
        audio.play(SOUND.denied)
      }
      return
    }

    const head = this.parts.lurdinhaHead() ?? hud.coinCentre()
    const fromCell = this.lastTapCentre ?? bag.buttonCentre()

    if (reply.action === 'sell') {
      // The coins leave from the footer's coin, the very total the player read (#350); taken before the footer clears.
      const fromFooter = bag.footerCoinCentre() ?? head
      const reis = reply.reis ?? 0
      const coins = Math.min(Math.max(1, reis), FEEL.maxCoinsFlying)
      const landings = FlyingIcons.landings(coins, DEFAULT_FLIGHT)
      hud.rollNextRiseOver({ delayMs: landings.firstMs, durationMs: Math.max(FEEL.countUpMs, landings.spreadMs) })
      store.changed()
      bag.refresh()

      if (reply.itemId) {
        flying.fly(reply.itemId, fromCell, () => this.parts.lurdinhaHead() ?? head, 1)
      }
      let landed = 0
      flying.fly(
        COIN_ICON,
        fromFooter,
        () => hud.coinCentre(),
        coins,
        () => {
          landed++
          audio.playInRow(SOUND.coin)
          if (landed === coins) audio.play(SOUND.sell)
        },
        DEFAULT_FLIGHT,
      )
      return
    }

    // Buy: coins fly from the réis pill to Tia Lurdinha's head; when the last lands, the seed flies into the Bolsa button.
    store.changed()
    bag.refresh()
    const coins = Math.min(Math.max(1, reply.qty ?? 1), FEEL.maxCoinsFlying)
    let landed = 0
    flying.fly(
      COIN_ICON,
      hud.coinCentre(),
      () => this.parts.lurdinhaHead() ?? head,
      coins,
      () => {
        landed++
        if (landed !== coins) return
        if (reply.itemId) {
          flying.fly(
            reply.itemId,
            this.parts.lurdinhaHead() ?? head,
            () => bag.buttonMouth(),
            1,
            () => {
              bag.pulseButton()
              audio.play(SOUND.buy)
            },
          )
        } else {
          audio.play(SOUND.buy)
        }
      },
    )
  }
}
