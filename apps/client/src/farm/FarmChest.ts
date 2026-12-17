import Phaser from 'phaser'
import { FARM_COMMAND, FARM_REFUSAL, INVENTORY, type ItemStack, type PlayerCommand, type PlayerDoc } from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { CHEST, slotsTitle } from '../constants/chest'
import { BAG, BAG_LAYER, BAG_TAB_ICON, UI_DEPTH } from '../constants/ui'
import type { BagEntry, BagPanel, BagView } from '../ui/BagPanel'
import { PlankButton } from '../ui/kit/PlankButton'
import { shakeFeel } from '../ui/kit/feel'
import type { Toast } from '../ui/kit/Toast'
import { BAG_FULL_SHAKE } from '../constants/interaction'
import { shippingDeal, stackEntries } from './bagViews'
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
 * The Baú beside the farmhouse door (#410). Opened standing by it, the Bolsa's sheet shows two tabs, each titled with
 * its slots in use ("Bolsa 12/20", "Baú 5/20"): a tap on a stack moves it to the other side, as much as fits (the
 * server's rule, predicted). "Guardar iguais" on a plank over the sheet stores every Bolsa stack the Baú already holds.
 * The lid swings open with the sheet and shuts when it closes.
 */
export class FarmChest {
  readonly views: readonly [BagView, BagView]
  private readonly plank: PlankButton
  private opened = false

  constructor(private readonly parts: FarmChestParts) {
    const { scene, session } = parts
    const doc = session.store.doc
    this.views = [this.bagSide(doc), this.chestSide(doc)]
    const { w, h } = CHEST.plank
    this.plank = new PlankButton(scene, { text: CHEST.text.storeMatching }, { w, h }, UI_DEPTH + BAG_LAYER.icon, () =>
      this.storeMatching(),
    )
    this.plank.body.setVisible(false)
    const watch = () => this.follow()
    scene.events.on(Phaser.Scenes.Events.UPDATE, watch)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, watch))
  }

  get isOpen(): boolean {
    return this.opened
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.plank.body
  }

  /** The "Guardar iguais" plank's centre on the screen while it shows (scripted checks). */
  plankCentre(): { x: number; y: number } | null {
    return this.plank.body.visible ? { x: this.plank.body.x, y: this.plank.body.y } : null
  }

  /** Opens the sheet on the Bolsa's tab; the lid swings back with a creak. */
  open(): void {
    this.parts.bag.open(this.views)
    if (!this.parts.bag.isOpen) return
    this.opened = true
    this.parts.image?.setFrame(CHEST.frames.open)
    this.parts.play(CHEST.sounds.open)
  }

  /** Keeps the plank over the sheet while one of the chest's tabs shows; shuts the lid once the sheet is gone. */
  private follow(): void {
    const { bag } = this.parts
    const showing = this.views.some((view) => bag.isShowing(view))
    if (showing) {
      this.plank.body
        .setVisible(true)
        .setPosition(Math.round(bag.sheetCentreX), Math.round(bag.tabsTop - CHEST.plank.gap - CHEST.plank.h / 2))
      return
    }
    this.plank.body.setVisible(false)
    if (!this.opened) return
    this.opened = false
    this.parts.image?.setFrame(CHEST.frames.closed)
    this.parts.play(CHEST.sounds.close)
  }

  private bagSide(doc: PlayerDoc): BagView {
    return {
      tabIcon: BAG_TAB_ICON.bag,
      title: () => slotsTitle(CHEST.text.bag, doc.inventory.length, INVENTORY.bagSlots),
      emptyTitle: CHEST.text.bag,
      minRows: Math.ceil(INVENTORY.bagSlots / BAG.columns),
      tabBadge: () => String(doc.inventory.length),
      entries: () => stackEntries(doc.inventory),
      dealOf: shippingDeal,
      onTap: (entry) => this.move(FARM_COMMAND.guardarNoBau, stackIndexOf(doc.inventory, entry)),
    }
  }

  private chestSide(doc: PlayerDoc): BagView {
    return {
      tabIcon: CHEST.tabIcon,
      title: () => slotsTitle(CHEST.text.chest, doc.chest.length, INVENTORY.chestSlots),
      emptyTitle: CHEST.text.emptyChest,
      minRows: Math.ceil(INVENTORY.chestSlots / BAG.columns),
      tabBadge: () => String(doc.chest.length),
      entries: () => stackEntries(doc.chest),
      dealOf: shippingDeal,
      onTap: (entry) => this.move(FARM_COMMAND.pegarDoBau, stackIndexOf(doc.chest, entry)),
    }
  }

  private move(type: typeof FARM_COMMAND.guardarNoBau | typeof FARM_COMMAND.pegarDoBau, index: number): void {
    if (index < 0) return
    this.send({ type, index }, type === FARM_COMMAND.guardarNoBau ? SOUND.toolStowed : SOUND.toolTaken)
  }

  private storeMatching(): void {
    this.send({ type: FARM_COMMAND.guardarIguais }, SOUND.toolStowed)
  }

  /** Runs a move; a refusal sounds denied and says why over the sheet (the plank shakes when it was its own). */
  private send(command: PlayerCommand, sound: string): void {
    const { session, play, toast, bag, scene } = this.parts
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
      shakeFeel(scene, [this.plank.body], BAG_FULL_SHAKE)
    }
  }
}
