import Phaser from 'phaser'
import {
  chestSlotsOf,
  FARM_COMMAND,
  fishingGearEquipped,
  isRodItem,
  FARM_REFUSAL,
  INVENTORY,
  countOf,
  matchesChest,
  roomFor,
  type ItemStack,
  type PlayerCommand,
  type PlayerDoc,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { CHEST, STORE_MATCHING } from '../constants/chest'
import { SHOP_TEXT } from '../constants/shop'
import { BAG, BAG_TAB_ICON } from '../constants/ui'
import type { BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import type { FlyingIcons } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import { ANA_SHOP } from '../constants/anaShop'
import { stackName, shippingDeal, stackEntries } from './bagViews'
import type { FarmSession } from './FarmSession'

export interface FarmChestParts {
  scene: Phaser.Scene
  session: FarmSession
  bag: BagPanel
  toast: Toast
  flying: FlyingIcons
  /** The chest's picture on the map: its lid opens while the sheet is open. */
  image: Phaser.GameObjects.Image | undefined
  play: (id: string, semitones?: number) => void
}

/** Where a shown entry's stack is in the doc's list (the sheet sorts them; equal stacks are the same to move). */
function stackIndexOf(stacks: readonly ItemStack[], entry: BagEntry): number {
  return stacks.findIndex((s) => s.itemId === entry.itemId && s.quality === entry.quality && s.qty === entry.qty)
}

/** "6 → 4", or just "6" when nothing can move. */
const changeOf = (held: number, moved: number): string => (moved ? `${held} → ${held + moved}` : String(held))

/**
 * The Baú beside the farmhouse door (#410). Opened standing by it, the Bolsa's sheet shows two named tabs.
 * The selected quantity moves between the tabs. The Bolsa tab's small key, Guardar iguais, sends every matching stack
 * in one go. The Baú's slots, with the steps paid (#409), fill as many pages as they need. The lid swings open with the
 * sheet and shuts when it closes.
 */
export class FarmChest {
  readonly views: readonly [BagView, BagView]
  private opened = false
  private lidHolds = 0
  private dropLid: () => void = () => {}

  constructor(private readonly parts: FarmChestParts) {
    const { scene, session } = parts
    const doc = session.store.doc
    this.views = [this.side(doc, true), this.side(doc, false)]
    const watch = () => this.follow()
    scene.events.on(Phaser.Scenes.Events.UPDATE, watch)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, watch))
  }

  get isOpen(): boolean {
    return this.opened
  }

  /** Opens the sheet on the Bolsa's tab; the lid swings back with a creak. */
  open(): void {
    this.parts.bag.open(this.views)
    if (!this.parts.bag.isOpen) return
    this.opened = true
    this.dropLid = this.raiseLid()
  }

  /** Swings the lid open, for as long as anyone holds it (the sheet, the Baú growing); the call returned lets go. */
  raiseLid(): () => void {
    if (this.lidHolds++ === 0) this.setLid(CHEST.frames.open, CHEST.sounds.open)
    let held = true
    return () => {
      if (!held) return
      held = false
      if (--this.lidHolds === 0) this.setLid(CHEST.frames.closed, CHEST.sounds.close)
    }
  }

  private setLid(frame: string, sound: string): void {
    this.parts.image?.setFrame(frame)
    this.parts.play(sound)
  }

  private follow(): void {
    if (!this.opened || this.views.some((view) => this.parts.bag.isShowing(view))) return
    this.opened = false
    this.dropLid()
  }

  private side(doc: PlayerDoc, store: boolean): BagView {
    // The session replaces the inventories when a command is answered, so read both lists lazily.
    const source = () => (store ? doc.inventory : doc.chest)
    const dest = () => (store ? doc.chest : doc.inventory)
    const from = store ? BAG_TAB_ICON.bag : CHEST.tabIcon
    const to = store ? CHEST.tabIcon : BAG_TAB_ICON.bag
    const title = store ? CHEST.text.bag : CHEST.text.chest
    // A starter rod may be put away, but never while in hand.
    const equipped = (entry: BagEntry) =>
      store && fishingGearEquipped(doc, entry.itemId)
        ? isRodItem(entry.itemId)
          ? ANA_SHOP.hand
          : ANA_SHOP.hooked
        : undefined
    const max = (e: BagEntry) =>
      Math.min(e.qty, roomFor(dest(), store ? chestSlotsOf(doc) : INVENTORY.bagSlots, e.itemId, e.quality))
    const own: Partial<BagView> = store
      ? {
          title: () => title,
          quick: {
            iconId: STORE_MATCHING.icon,
            count: () => doc.inventory.filter((stack) => matchesChest(doc, stack)).length,
            run: () => this.storeMatching(),
          },
        }
      : { slots: () => chestSlotsOf(doc), emptyPage: CHEST.text.freeSlots }
    return {
      shop: true,
      tabIcon: from,
      title: () => (store ? title : `${title} ${doc.chest.length}/${chestSlotsOf(doc)}`),
      get heading() {
        return store ? CHEST.text.slots(doc.inventory.length, INVENTORY.bagSlots) : undefined
      },
      keepTitle: true,
      emptyTitle: store ? CHEST.text.bag : CHEST.text.emptyChest,
      minRows: Math.ceil(INVENTORY.bagSlots / BAG.columns),
      ...own,
      entries: () => stackEntries(source()).map((entry) => (equipped(entry) ? { ...entry, dimmed: true } : entry)),
      nameOf: stackName,
      dealOf: shippingDeal,
      detailsOf: (entry, qty) => {
        const lock = equipped(entry)
        if (lock) return [[lock]]
        const n = Math.min(max(entry), qty)
        const held = countOf(dest(), entry.itemId, entry.quality)
        return [
          [{ icon: from }, title + ' ' + changeOf(entry.qty, -n)],
          [{ icon: to }, (store ? CHEST.text.chest : CHEST.text.bag) + ' ' + changeOf(held, n)],
        ]
      },
      actionOf: (entry) => {
        const lock = equipped(entry)
        if (lock) return { label: lock, disabled: true, locked: true }
        const limit = max(entry)
        if (!limit) return { label: store ? CHEST.text.chestFull : CHEST.text.bagFull, disabled: true }
        return {
          label: store ? SHOP_TEXT.store : SHOP_TEXT.take,
          max: limit,
          startMax: true,
          run: (qty) => {
            const index = stackIndexOf(source(), entry)
            if (index < 0) return
            this.send(
              { type: store ? FARM_COMMAND.guardarNoBau : FARM_COMMAND.pegarDoBau, index, qty },
              store ? SOUND.toolStowed : SOUND.toolTaken,
            )
          },
        }
      },
    }
  }

  /** Every matching stack goes at once; on the sheet they leave their cells one after another for the Baú's tab. */
  private storeMatching(): void {
    const { session, bag, play, toast } = this.parts
    const { doc } = session.store
    const cells = bag.shownEntries().map((entry, index) => ({ ...entry, index, at: bag.cellCentre(index) }))
    const matching = doc.inventory.filter((stack) => matchesChest(doc, stack)).map((stack) => ({ ...stack }))
    // Held first: the command redraws the sheet, and what stays would jump into the cells the others fly from.
    const letGo = bag.holdSheet()
    const { refusal } = session.run({ type: FARM_COMMAND.guardarIguais })
    if (refusal) {
      letGo()
      play(SOUND.denied)
      bag.shakeQuick()
      if (matching.length) toast.show(CHEST.text.chestFull, CHEST.tabIcon)
      else toast.show(CHEST.text.nothingToStore, CHEST.tabIcon)
      return
    }
    // What had no room stays where it is.
    const left = doc.inventory.map((stack) => ({ ...stack }))
    const isAllStored = !left.some((stack) => matchesChest(doc, stack))
    const gone = cells.filter((cell) => {
      if (!matching.some((s) => s.itemId === cell.itemId && s.quality === cell.quality)) return false
      const kept = left.findIndex((s) => s.itemId === cell.itemId && s.quality === cell.quality && s.qty === cell.qty)
      if (kept >= 0) left.splice(kept, 1)
      return kept < 0
    })
    this.flyToChest(gone, letGo, isAllStored ? CHEST.text.allStored : CHEST.text.chestFull)
  }

  private flyToChest(
    gone: readonly (BagEntry & { index: number; at: { x: number; y: number } | null })[],
    letGo: () => void,
    notice: string,
  ): void {
    const { bag, flying, play, toast } = this.parts
    bag.emptyCells(gone.map(({ index }) => index))
    const { everyMs, spreadMs } = STORE_MATCHING
    const apart = Math.min(everyMs, spreadMs / Math.max(1, gone.length - 1))
    let landed = 0
    gone.forEach(({ itemId, at }, k) => {
      const to = bag.tabIconCentre(CHEST.chestTab)
      const land = () => {
        play(SOUND.toolStowed, Math.min(landed, STORE_MATCHING.risingStacks) * 2)
        bag.hopTab(CHEST.chestTab)
        if (++landed < gone.length) return
        letGo()
        toast.show(notice, CHEST.tabIcon)
      }
      if (!at || !to) return land()
      flying.fly(itemId, at, () => bag.tabIconCentre(CHEST.chestTab) ?? to, 1, land, {
        ...STORE_MATCHING.flight,
        delayMs: k * apart,
        waitsInPlace: true,
      })
    })
  }

  /** Runs a move; a refusal sounds denied and says why over the sheet. */
  private send(command: PlayerCommand, sound: string): void {
    const { session, play, toast, bag } = this.parts
    const { refusal } = session.run(command)
    if (!refusal) {
      play(sound)
      bag.refresh()
      return
    }
    play(SOUND.denied)
    if (refusal === FARM_REFUSAL.chestFull) toast.show(CHEST.text.chestFull, CHEST.tabIcon)
    else if (refusal === FARM_REFUSAL.bagFull) toast.show(CHEST.text.bagFull, BAG_TAB_ICON.bag)
  }
}
