import {
  basicCrateSeeds,
  cropOfSeed,
  CROPS,
  FARM_COMMAND,
  FARM_REFUSAL,
  type CommandOutcome,
  type FarmCommand,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { PIECE_SQUASH } from '../constants/effects'
import { SEED_CRATE_TEXT } from '../constants/farm'
import { BAG_FULL_NOTE, BAG_TAB_ICON, COIN_ICON, FEEL, FOOTER_TEXT } from '../constants/ui'
import { STALL_FEEL, STALL_TEXT } from '../constants/village'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import type { Deal } from '../ui/bag/footerDeal'
import type { FarmHud } from '../ui/FarmHud'
import { squashFeel } from '../ui/kit/feel'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import type { FarmSession } from './FarmSession'

export interface SeedCrateParts {
  scene: Phaser.Scene
  session: FarmSession
  bag: BagPanel
  hud: FarmHud
  toast: Toast
  audio: GameAudio
  flying: FlyingIcons
  /** The crate's picture on the map (it squashes as a seed comes out). */
  image: Phaser.GameObjects.Image | undefined
  /** Where the crate is on the screen (coins fly into it, seeds out of it). */
  onScreen: () => ScreenPoint
}

/**
 * Tia Lurdinha's seed crate at the farm gate (#135): the Bolsa sheet with one tab, 'Caixote'. The basic seeds come
 * first (no count: no limit), then the seeds of the day with what is left (a sold-out one faded with '0'). A tap
 * selects, a second tap buys 1, a long press buys 10 or what is left. The buy is an intent: the server checks the
 * réis, the stock and the Nível; the coins and the seed fly on its answer. When the server draws a new day while the
 * sheet is open, the sheet closes with a toast.
 */
export class SeedCrate {
  private readonly view: BagView
  /** The cell a buy was sent from (where the seed's flight is aimed back at the bag). */
  private lastTapCentre: ScreenPoint | undefined
  private shownDay: number

  constructor(private readonly parts: SeedCrateParts) {
    const { session } = parts
    this.shownDay = this.store.doc.seedCrate.day
    this.view = {
      tabIcon: BAG_TAB_ICON.seedCrate,
      title: () => SEED_CRATE_TEXT.tab,
      emptyTitle: SEED_CRATE_TEXT.empty,
      entries: () => this.entries(),
      nameOf: (entry) => cropOfSeed(entry.itemId)?.name,
      dealOf: (entry) => this.dealOf(entry),
      longPressQty: (entry) => this.packOf(entry),
      selectToAct: true,
      onTap: (entry) => this.buy(entry, 1),
      onLongPress: (entry) => this.buy(entry, this.packOf(entry)),
    }
    session.on('answered', (command, outcome) => this.answered(command, outcome))
    session.on('refused', (refusal) => this.refused(refusal))
    this.store.onChange(() => this.newDayCheck())
  }

  private get store(): PlayerStore {
    return this.parts.session.store
  }

  open(): void {
    this.shownDay = this.store.doc.seedCrate.day
    this.parts.bag.open([this.view])
  }

  /** Basic seeds first (ladder order, no count), then the seeds of the day with their stock. */
  private entries(): BagEntry[] {
    const doc = this.store.doc
    const basics = basicCrateSeeds(doc.progress.level).map((crop) => ({
      itemId: crop.seedId,
      quality: 0,
      qty: 0,
      label: '',
    }))
    const daily = CROPS.filter((crop) => doc.seedCrate.stock[crop.seedId] !== undefined).map((crop) => {
      const left = doc.seedCrate.stock[crop.seedId] ?? 0
      return { itemId: crop.seedId, quality: 0, qty: left, label: String(left), dimmed: left === 0 }
    })
    return [...basics, ...daily]
  }

  /** One seed at its price, or "sold out" for a seed of the day at 0. */
  private dealOf(entry: BagEntry): Deal {
    if (this.left(entry) <= 0) return { kind: 'note', words: FOOTER_TEXT.soldOut }
    return { kind: 'price', qty: 1, unit: cropOfSeed(entry.itemId)?.seedPrice ?? 0 }
  }

  /** What a long press buys: 10, or what is left of a seed of the day. */
  private packOf(entry: BagEntry): number {
    return Math.min(STALL_FEEL.bulkBuyQty, this.left(entry))
  }

  /** Units left of a seed of the day; the basic seeds have no limit. */
  private left(entry: BagEntry): number {
    return this.store.doc.seedCrate.stock[entry.itemId] ?? Number.POSITIVE_INFINITY
  }

  private buy(entry: BagEntry, qty: number): void {
    const { session, audio, toast, bag } = this.parts
    const crop = cropOfSeed(entry.itemId)
    if (!crop) return
    if (qty <= 0 || this.left(entry) < qty) {
      bag.dropPack()
      audio.play(SOUND.denied)
      toast.show(SEED_CRATE_TEXT.soldOut, BAG_TAB_ICON.seedCrate)
      return
    }
    const cost = crop.seedPrice * qty
    const have = this.store.doc.wallet.reis
    if (have < cost) {
      this.notEnoughMoney(cost - have)
      return
    }
    const { refusal } = session.run({ type: FARM_COMMAND.buySeed, seedId: crop.seedId, qty })
    if (refusal) {
      audio.play(SOUND.denied)
      bag.dropPack()
      bag.refresh()
      if (refusal === FARM_REFUSAL.bagFull) toast.show(BAG_FULL_NOTE.text, BAG_TAB_ICON.bag)
    }
  }

  private notEnoughMoney(shortBy: number): void {
    this.parts.bag.dropPack()
    this.parts.bag.blinkFooterPrice()
    this.parts.audio.play(SOUND.denied)
    this.parts.toast.show(STALL_TEXT.missingReis(shortBy))
  }

  /** The server sold: coins fly from the réis into the crate, then the seed flies out of it into the Bolsa. */
  private answered(command: FarmCommand, outcome: CommandOutcome): void {
    if (command.type !== FARM_COMMAND.buySeed || outcome.refusal) return
    const { flying, hud, bag, audio, scene, image } = this.parts
    const coins = Math.min(Math.max(1, command.qty), FEEL.maxCoinsFlying)
    let landed = 0
    flying.fly(COIN_ICON, hud.coinCentre(), this.parts.onScreen, coins, () => {
      landed++
      audio.playInRow(SOUND.coin)
      if (landed !== coins) return
      if (image) squashFeel(scene, image, PIECE_SQUASH)
      flying.fly(
        command.seedId,
        this.parts.onScreen(),
        () => bag.buttonMouth(),
        1,
        () => {
          bag.pulseButton()
          audio.play(SOUND.buy)
        },
      )
    })
  }

  /** The server said no (the stock ran out meanwhile, a new day's draw): the sheet shows the truth again. */
  private refused(refusal: string): void {
    if (!this.parts.bag.isShowing(this.view)) return
    this.parts.bag.dropPack()
    this.parts.bag.refresh()
    if (refusal === FARM_REFUSAL.soldOut || refusal === FARM_REFUSAL.notInCrate) {
      this.parts.toast.show(SEED_CRATE_TEXT.soldOut, BAG_TAB_ICON.seedCrate)
    } else if (refusal === FARM_REFUSAL.notEnoughMoney) {
      this.notEnoughMoney(1)
    } else if (refusal === FARM_REFUSAL.bagFull) {
      this.parts.toast.show(BAG_FULL_NOTE.text, BAG_TAB_ICON.bag)
    }
  }

  /** The server drew a new day: an open crate sheet closes and says so. */
  private newDayCheck(): void {
    const day = this.store.doc.seedCrate.day
    if (day === this.shownDay) return
    this.shownDay = day
    if (!this.parts.bag.isShowing(this.view)) return
    this.parts.bag.close()
    this.parts.audio.play(SOUND.open)
    this.parts.toast.show(SEED_CRATE_TEXT.restocked, BAG_TAB_ICON.seedCrate)
  }
}
