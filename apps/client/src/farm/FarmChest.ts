import Phaser from 'phaser'
import {
  FARM_COMMAND,
  fishingGearEquipped,
  isRodItem,
  FARM_REFUSAL,
  INVENTORY,
  countOf,
  roomFor,
  type ItemStack,
  type PlayerCommand,
  type PlayerDoc,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { CHEST } from '../constants/chest'
import { SHOP_TEXT } from '../constants/shop'
import { BAG, BAG_TAB_ICON } from '../constants/ui'
import type { BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import type { Toast } from '../ui/kit/Toast'
import { ANA_SHOP } from '../constants/anaShop'
import { stackName, shippingDeal, stackEntries } from './bagViews'
import type { FarmSession } from './FarmSession'

export interface FarmChestParts {
  scene: Phaser.Scene
  session: FarmSession
  bag: BagPanel
  toast: Toast
  /** The chest's picture on the map: its lid opens while the sheet is open. */
  image: Phaser.GameObjects.Image | undefined
  play: (id: string) => void
}

/** Where a shown entry's stack is in the doc's list (the sheet sorts them; equal stacks are the same to move). */
function stackIndexOf(stacks: readonly ItemStack[], entry: BagEntry): number {
  return stacks.findIndex((s) => s.itemId === entry.itemId && s.quality === entry.quality && s.qty === entry.qty)
}

/**
 * The Baú beside the farmhouse door (#410). Opened standing by it, the Bolsa's sheet shows two named tabs.
 * The selected quantity moves between the tabs. Guardar iguais transfers matching stacks in one go.
 * The lid swings open with the sheet and shuts when it closes.
 */
export class FarmChest {
  readonly views: readonly [BagView, BagView]
  private opened = false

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
    this.parts.image?.setFrame(CHEST.frames.open)
    this.parts.play(CHEST.sounds.open)
  }

  private follow(): void {
    if (!this.opened || this.views.some((view) => this.parts.bag.isShowing(view))) return
    this.opened = false
    this.parts.image?.setFrame(CHEST.frames.closed)
    this.parts.play(CHEST.sounds.close)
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
      Math.min(e.qty, roomFor(dest(), store ? INVENTORY.chestSlots : INVENTORY.bagSlots, e.itemId, e.quality))
    return {
      shop: true,
      tabIcon: from,
      title: () => title,
      keepTitle: true,
      emptyTitle: store ? CHEST.text.bag : CHEST.text.emptyChest,
      minRows: Math.ceil((store ? INVENTORY.bagSlots : INVENTORY.chestSlots) / BAG.columns),
      quick: { label: CHEST.text.storeMatching, run: () => this.storeMatching() },
      entries: () => stackEntries(source()).map((entry) => (equipped(entry) ? { ...entry, dimmed: true } : entry)),
      nameOf: stackName,
      dealOf: shippingDeal,
      detailsOf: (entry, qty) => {
        const lock = equipped(entry)
        if (lock) return [[lock]]
        const n = Math.min(max(entry), qty)
        const held = countOf(dest(), entry.itemId, entry.quality)
        return [
          [{ icon: from }, title + ' ' + entry.qty + ' → ' + (entry.qty - n)],
          [{ icon: to }, (store ? CHEST.text.chest : CHEST.text.bag) + ' ' + held + ' → ' + (held + n)],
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

  private storeMatching(): void {
    this.send({ type: FARM_COMMAND.guardarIguais }, SOUND.toolStowed)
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
    else if (refusal === FARM_REFUSAL.nothingToStore) {
      toast.show(CHEST.text.nothingToStore)
    }
  }
}
