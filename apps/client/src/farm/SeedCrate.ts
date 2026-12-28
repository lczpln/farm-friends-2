import { buyDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import { seedHint, SHOP_TEXT } from '../constants/shop'
import {
  basicCrateSeeds,
  cropOfSeed,
  CROPS,
  FARM_COMMAND,
  FARM_REFUSAL,
  isBasicCrateSeed,
  seedPriceFor,
  type CommandOutcome,
  type CropSheet,
  type FarmCommand,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { buyAction } from './shopActions'
import { shopFeedback } from './shopFeedback'
import { SEED_CRATE_TEXT } from '../constants/farm'
import { BAG_FULL_NOTE, BAG_TAB_ICON, FOOTER_TEXT } from '../constants/ui'
import { STALL_TEXT } from '../constants/village'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import type { Deal } from '../ui/bag/footerDeal'
import type { FarmHud } from '../ui/FarmHud'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import type { FarmSession } from './FarmSession'

export interface SeedCrateParts {
  scene: Phaser.Scene
  session: FarmSession
  bag: BagPanel
  hud: FarmHud
  toast: Toast
  audio: GameAudio
}

/**
 * Tia Lurdinha's seed crate at the farm gate (#135): the Bolsa sheet with two tabs (Lucas 2026-12-27), 'Hoje' for the
 * seeds of the day with what is left (a sold-out one faded with '0') and 'Sempre tem' for the basic ones (no count: no
 * limit), each from the newest seed to the oldest. The buy is an intent: the server checks the réis, the stock and the
 * Nível; the coins and the seed fly on its answer. When the server draws a new day while the sheet is open, the sheet
 * closes with a toast.
 */
export class SeedCrate {
  private readonly today: BagView
  private readonly always: BagView
  /** The cell a buy was sent from (where the seed's flight is aimed back at the bag). */
  private readonly pending = new Map<string, ScreenPoint>()
  private shownDay: number

  constructor(private readonly parts: SeedCrateParts) {
    const { session } = parts
    this.shownDay = this.store.doc.seedCrate.day
    const shared = {
      shop: true,
      keepTitle: true,
      emptyTitle: SEED_CRATE_TEXT.empty,
      cropOfSeed,
      nameOf: (entry: BagEntry) => cropOfSeed(entry.itemId)?.name,
      dealOf: (entry: BagEntry, qty?: number) => this.dealOf(entry, qty),
      actionOf: (entry: BagEntry) => {
        const crop = cropOfSeed(entry.itemId)
        if (!crop) return
        return buyAction(
          this.store.doc,
          crop.seedId,
          (qty) => seedPriceFor(this.store.doc, crop.seedId, this.store.now(), qty),
          crop.unlockLevel,
          (qty, centre) => this.buy(entry, qty, centre),
          this.left(entry),
        )
      },
    } satisfies Partial<BagView>
    this.today = {
      ...shared,
      heading: SHOP_TEXT.crateToday,
      tabIcon: BAG_TAB_ICON.seedCrate,
      title: () => SEED_CRATE_TEXT.todayTab,
      entries: () => this.seedsOfTheDay(),
    }
    this.always = {
      ...shared,
      heading: SHOP_TEXT.crateAlways,
      tabIcon: BAG_TAB_ICON.seeds,
      title: () => SEED_CRATE_TEXT.alwaysTab,
      entries: () => this.basicSeeds(),
    }
    session.on('answered', (command, outcome) => this.answered(command, outcome))
    session.on('refused', (refusal) => this.refused(refusal))
    this.store.onChange(() => this.newDayCheck())
  }

  private get store(): PlayerStore {
    return this.parts.session.store
  }

  /**
   * Opens on the seeds of the day, or on the ones it always has once those are all sold out (Lucas 2026-12-27). A crate
   * with none drawn (up to Nível 5, and until midnight after it) has no tab for them.
   */
  open(): void {
    const { day, stock } = this.store.doc.seedCrate
    this.shownDay = day
    const left = Object.values(stock)
    const views = left.length > 0 ? [this.today, this.always] : [this.always]
    const first = left.some((units) => units > 0) ? this.today : this.always
    this.parts.bag.open(views, views.indexOf(first))
  }

  private get isShowing(): boolean {
    return [this.today, this.always].some((view) => this.parts.bag.isShowing(view))
  }

  private basicSeeds(): BagEntry[] {
    return newestFirst(basicCrateSeeds(this.store.doc.progress.level)).map((crop) => ({
      itemId: crop.seedId,
      quality: 0,
      qty: 0,
      label: '',
    }))
  }

  private seedsOfTheDay(): BagEntry[] {
    const doc = this.store.doc
    return newestFirst(CROPS.filter((crop) => doc.seedCrate.stock[crop.seedId] !== undefined)).map((crop) => {
      const left = doc.seedCrate.stock[crop.seedId] ?? 0
      return {
        itemId: crop.seedId,
        quality: 0,
        qty: left,
        label: String(left),
        dimmed: left === 0,
        ...levelLock(crop.unlockLevel > doc.progress.level, seedHint(crop.id)),
      }
    })
  }

  /** The seeds picked at their price, or "sold out" for a seed of the day at 0. */
  private dealOf(entry: BagEntry, qty?: number): Deal {
    if (this.left(entry) <= 0) return { kind: 'note', words: FOOTER_TEXT.soldOut }
    return buyDeal(this.store.doc, cropOfSeed(entry.itemId)?.seedPrice ?? 0, this.store.now(), qty)
  }

  /** Units left of a seed of the day; the basic seeds have no limit. */
  private left(entry: BagEntry): number {
    return this.store.doc.seedCrate.stock[entry.itemId] ?? Number.POSITIVE_INFINITY
  }

  private buy(entry: BagEntry, qty: number, centre: ScreenPoint): void {
    const { session, audio, toast, bag } = this.parts
    const crop = cropOfSeed(entry.itemId)
    if (!crop) return
    if (qty <= 0 || this.left(entry) < qty) {
      audio.play(SOUND.denied)
      toast.show(SEED_CRATE_TEXT.soldOut, BAG_TAB_ICON.seedCrate)
      return
    }
    const cost = seedPriceFor(this.store.doc, crop.seedId, this.store.now(), qty)
    const have = this.store.doc.wallet.reis
    if (have < cost) {
      this.notEnoughMoney(cost - have)
      return
    }
    if (this.pending.has(crop.seedId) && session.pendingCommands > 0) return
    this.pending.set(crop.seedId, centre)
    const { refusal } = session.run({ type: FARM_COMMAND.buySeed, seedId: crop.seedId, qty })
    if (refusal) {
      this.pending.delete(crop.seedId)
      audio.play(SOUND.denied)
      bag.refresh()
      if (refusal === FARM_REFUSAL.bagFull) toast.show(BAG_FULL_NOTE.text, BAG_TAB_ICON.bag)
    } else bag.awaitTrade()
  }

  private notEnoughMoney(shortBy: number): void {
    this.parts.bag.blinkFooterPrice()
    this.parts.audio.play(SOUND.denied)
    this.parts.toast.show(STALL_TEXT.missingReis(shortBy))
  }

  private answered(command: FarmCommand, outcome: CommandOutcome): void {
    if (command.type !== FARM_COMMAND.buySeed || outcome.refusal) return
    const cell = this.pending.get(command.seedId)
    this.pending.delete(command.seedId)
    const crop = cropOfSeed(command.seedId)
    if (!crop) return
    const boughtOn = isBasicCrateSeed(crop) ? this.always : this.today
    shopFeedback(
      this.parts,
      this.parts.bag.isShowing(boughtOn) ? cell : undefined,
      command.seedId,
      seedPriceFor(this.store.doc, crop.seedId, this.store.now(), command.qty),
      true,
    )
  }

  /** The server said no (the stock ran out meanwhile, a new day's draw): the sheet shows the truth again. */
  private refused(refusal: string): void {
    if (!this.isShowing) return
    this.parts.bag.tradeRefused()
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
    this.pending.clear()
    this.shownDay = day
    if (!this.isShowing) return
    this.parts.bag.close()
    this.parts.audio.play(SOUND.open)
    this.parts.toast.show(SEED_CRATE_TEXT.restocked, BAG_TAB_ICON.seedCrate)
  }
}

/** The seed just unlocked first; inside a Nível they keep the crops' own order. */
function newestFirst(crops: readonly CropSheet[]): CropSheet[] {
  return [...crops].sort((a, b) => b.unlockLevel - a.unlockLevel)
}
