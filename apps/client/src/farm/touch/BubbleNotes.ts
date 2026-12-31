import { REPAIR_ID } from '@ff2/shared'
import { FISHING_TEXT } from '../../constants/fishing'
import { ACTION } from '../../constants/interaction'
import { machineActions } from '../../edit/machineActions'
import type { ActionCounts, ActionExtras } from '../../interaction/ActionBubbles'
import type { Interactable } from '../../interaction/Interactable'
import { RepairPieces } from '../RepairPieces'
import { isSpent } from '../heldSpent'
import { onlySeed, plantCount, seedBubbleOptions } from '../seedBag'
import { BRIDGE_DOOR_TARGET, fenceLineOf } from './BubbleOffer'
import type { FarmTouchParts } from './FarmTouchParts'
import type { VisitLock } from './VisitLock'
import { LOCKED_ICON_ON_VISIT } from './VisitLock'
import { fellsFruitTree } from './fruitTree'

/** What a bubble carries beside its icon: a price, a name, a lock, a number. */
export class BubbleNotes {
  constructor(
    private readonly parts: FarmTouchParts,
    private readonly visit: VisitLock,
  ) {}

  /**
   * Aumentar carries the next step's price (or the Nível it waits for) on a line under it, greyed when out of reach;
   * Pescar on water the Nível doesn't open yet is greyed with that Nível under it (#404); Regar is greyed while the can
   * is dry, as it could only come out of the Bolsa to go back.
   */
  extras(target: Interactable): ActionExtras {
    const extras: ActionExtras = machineActions(this.parts.store.doc, target.pieceId, this.parts.store.now())
    if (target.target === BRIDGE_DOOR_TARGET && target.actions.includes(ACTION.travel))
      extras[ACTION.travel] = { iconId: 'desbloqueio-ponte' }
    if (target.actions.includes(ACTION.workbench))
      extras[ACTION.workbench] = { caption: { text: this.parts.bench()?.countdown ? 'Em construção' : 'Construir' } }
    if (target.actions.includes(ACTION.takeMachine))
      extras[ACTION.takeMachine] = { caption: { text: 'Pegar' }, iconId: this.parts.store.doc.bench?.machine }
    if (target.actions.includes(ACTION.growGarden)) {
      const grow = this.parts.gardenGate(target.pieceId)?.growBubble()
      if (grow) extras[ACTION.growGarden] = grow
    }
    const { doc } = this.parts.store
    if (target.actions.includes(ACTION.plant) && onlySeed(doc.inventory)) {
      // One kind of seed leaves nothing to pick: Plantar is that seed already (Lucas 2026-12-25).
      const [seed] = seedBubbleOptions(doc.inventory, doc.progress.level)
      extras[ACTION.plant] = seed
    }
    if (target.actions.includes(ACTION.water) && isSpent({ action: ACTION.water }, doc))
      extras[ACTION.water] = { empty: true }
    // Cutting a planted fruit tree throws its time grown away, so it is asked twice (Lucas 2026-12-28).
    if (target.actions.some((action) => fellsFruitTree({ target: target.target, action })))
      extras[ACTION.chop] = { opensList: true }
    if (target.actions.includes(ACTION.growChest)) {
      const grow = this.parts.chestGrowth()?.bubble()
      if (grow) extras[ACTION.growChest] = grow
    }
    const lockedUntil = target.actions.includes(ACTION.fish) ? this.parts.fishing?.lockedUntil() : null
    if (lockedUntil) extras[ACTION.fish] = { caption: { text: FISHING_TEXT.lockedCaption(lockedUntil) }, empty: true }
    if (target.actions.includes(ACTION.nameDog) && doc.dogName)
      extras[ACTION.nameDog] = { caption: { text: doc.dogName, above: true } }
    const site = this.parts.repairs()?.site
    const build = site?.buildCaption(target.pieceId)
    if (build && site) extras[ACTION.repairInfo] = { caption: { text: build }, iconId: site.buildIcon }
    const repair = RepairPieces.repairOfTarget(target.target)
    if (repair) {
      const mill = this.parts.monjolo()
      const oven = this.parts.oven()
      const nursery = this.parts.nursery()
      const bubble =
        repair === REPAIR_ID.viveiro && nursery?.usable
          ? nursery.bubble()
          : repair === REPAIR_ID.monjolo && mill?.usable
            ? mill.bubble()
            : repair === REPAIR_ID.forno && oven?.usable
              ? oven.bubble()
              : this.parts.repairs()?.bubbleOf(repair, target.pieceId)
      if (bubble) extras[ACTION.repairInfo] = bubble
      if (repair === REPAIR_ID.forno && oven?.usable) extras[ACTION.takeDishes] = oven.takeBubble()
    }
    for (const action of target.actions) {
      if (this.visit.locks(action)) extras[action] = { locked: true, iconId: LOCKED_ICON_ON_VISIT[action] }
    }
    return extras
  }

  /** The numbers on the bubbles: letters waiting to be read, and seeds to plant (`plantCount`). */
  counts(target: Interactable): ActionCounts {
    if (target.actions.includes(ACTION.letters) && this.parts.session.canWork) {
      const unread = this.parts.mailbox()?.unreadCount ?? 0
      return unread > 1 ? { [ACTION.letters]: unread } : {}
    }
    if (target.actions.includes(ACTION.storeFenceLine)) {
      // The numbers tell the two apart: this one alone, or every one of its line.
      return { [ACTION.storeFence]: 1, [ACTION.storeFenceLine]: fenceLineOf(this.parts, target) }
    }
    if (!target.actions.includes(ACTION.plant)) return {}
    return { [ACTION.plant]: plantCount(this.parts.store.doc.inventory) }
  }
}
