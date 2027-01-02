import { FARM_PIECE, isRiverOpen, REPAIR_ID, RIVER_DOOR, vec2, WORKBENCH_FRAME } from '@ff2/shared'
import { FENCE_TARGET } from '../../constants/fence'
import {
  ACTION,
  type ActionId,
  DOOR_TARGET_PREFIX,
  GARDEN_SIGN_TARGET,
  REPAIR_TARGET_PREFIX,
  ZONE_KIND,
} from '../../constants/interaction'
import type { Interactable } from '../../interaction/Interactable'
import type { Cell } from '../../interaction/SoilPainter'
import { RepairPieces } from '../RepairPieces'
import { SITE } from '../WorkSite'
import { treeLoot } from '../treeLoot'
import { visitorPlotAction } from '../visitorRules'
import type { FarmTouchParts } from './FarmTouchParts'
import type { PlotTouch } from './PlotTouch'

/** The mailbox's bubbles target (#289). */
const MAILBOX_TARGET = `piece:${FARM_PIECE.mailbox}`

/** The bridge's deck, which is the door to the river, and the bridge's own drawing (#275). */
export const BRIDGE_DOOR_TARGET = `${DOOR_TARGET_PREFIX}${RIVER_DOOR}`
const BRIDGE_REPAIR_TARGET = `${REPAIR_TARGET_PREFIX}${REPAIR_ID.ponte}`

export const WORKBENCH_TARGET = `piece:${WORKBENCH_FRAME}`

/** How many runs the fence's line holds that a tapped run is of. */
export function fenceLineOf({ fence }: FarmTouchParts, { pieceId }: Interactable): number {
  return pieceId === undefined ? 0 : (fence()?.lineLength(pieceId) ?? 0)
}

export function canNameDog({ session, repairs }: FarmTouchParts): boolean {
  return session.canWork && !!repairs()?.looksMended(REPAIR_ID.casinha)
}

function without(target: Interactable, left: ActionId): Interactable {
  return { ...target, actions: target.actions.filter((action) => action !== left) }
}

/** Which bubbles the farm's things offer now, to the owner or to a visitor. */
export class BubbleOffer {
  constructor(
    private readonly parts: FarmTouchParts,
    private readonly plots: PlotTouch,
  ) {}

  /**
   * Filters a target's bubbles to what fits its cell (visitors walk, and take from a friend's ripe plot; plots only
   * offer actions that fit).
   */
  offer(tapped: Interactable, cell: Cell): Interactable {
    const target = this.settledTarget(this.bridgeTarget(tapped))
    if (this.parts.repairs()?.site?.buildCaption(target.pieceId)) return { ...target, actions: [ACTION.repairInfo] }
    const repair = RepairPieces.repairOfTarget(target.target)
    if (repair === REPAIR_ID.viveiro && this.parts.nursery()?.usable) return target
    if (repair === REPAIR_ID.monjolo && this.parts.monjolo()?.usable) return target
    const oven = this.parts.oven()
    if (repair === REPAIR_ID.forno && oven?.usable) {
      if (!oven.isReady) return target
      const actions = target.actions.flatMap((action) =>
        action === ACTION.repairInfo ? [ACTION.takeDishes, action] : [action],
      )
      return { ...target, actions }
    }
    if (repair === REPAIR_ID.casinha && canNameDog(this.parts))
      return {
        ...target,
        actions: target.actions.flatMap((action) =>
          action === ACTION.repairInfo ? [ACTION.nameDog, ACTION.petDog] : [action],
        ),
      }
    // Other fully mended pieces no longer offer their repair information (#644).
    if (repair && repair !== 'bica' && !this.parts.repairs()?.cardOf(repair)) return without(target, ACTION.repairInfo)
    if (
      target.target === GARDEN_SIGN_TARGET &&
      this.parts.plots &&
      !this.parts.gardenGate(target.pieceId)?.growBubble()
    ) {
      // The garden is as big as it gets: the sign still offers moving the whole garden.
      return without(target, ACTION.growGarden)
    }
    if (!this.parts.plots) return this.visitorTarget(target, cell)
    // A run on its own has no line to store with it.
    if (target.target === FENCE_TARGET && fenceLineOf(this.parts, target) < 2)
      return without(target, ACTION.storeFenceLine)
    // The Baú at its largest only opens (#409).
    if (target.actions.includes(ACTION.growChest) && !this.parts.chestGrowth()?.bubble())
      return without(target, ACTION.growChest)
    const bench = this.parts.bench()
    if (bench && target.target === WORKBENCH_TARGET)
      return {
        ...target,
        anchor: vec2(target.anchor.x, target.anchor.y - SITE.bubbleLift - (bench.countdown ? 14 : 0)),
        actions: [
          ...target.actions.filter((id) => id !== ACTION.move),
          bench.ready ? ACTION.takeMachine : ACTION.workbench,
          ACTION.move,
        ],
      }
    if (target.target === MAILBOX_TARGET) return this.mailboxTarget(target)
    return target.target === `zone:${ZONE_KIND.plot}` ? this.plots.plotTarget(target, cell.u, cell.v) : target
  }

  /** A repair piece stays put until it is mended (the doghouse then moves with its dog), and while Tio works on it. */
  private settledTarget(target: Interactable): Interactable {
    const repair = RepairPieces.repairOfTarget(target.target)
    if (!repair || this.parts.repairs()?.looksMended(repair)) return target
    return without(target, ACTION.move)
  }

  /**
   * The bridge to the Rio da estrada (#275), by its drawing or its deck's cells: mended, all of it is the owner's way
   * over; broken, or on a friend's farm, all of it is a repair piece like the others.
   */
  private bridgeTarget(target: Interactable): Interactable {
    if (target.target !== BRIDGE_DOOR_TARGET && target.target !== BRIDGE_REPAIR_TARGET) return target
    return this.parts.plots && isRiverOpen(this.parts.store.doc)
      ? { ...target, target: BRIDGE_DOOR_TARGET, actions: [ACTION.walk, ACTION.travel] }
      : { ...target, target: BRIDGE_REPAIR_TARGET, actions: [ACTION.walk, ACTION.repairInfo] }
  }

  /** Only the owner sees what is waiting. One envelope, plus a separate gift when present. */
  private mailboxTarget(target: Interactable): Interactable {
    const mailbox = this.parts.mailbox()
    const single = mailbox?.unreadCount === 1
    return {
      ...target,
      onSelection: (selected) => mailbox?.setSelected(selected),
      actions: target.actions.filter((action) => {
        if (action === ACTION.openGift) return mailbox?.hasGift
        if (action === ACTION.readLetter) return single
        if (action === ACTION.letters) return !single
        return true
      }),
    }
  }

  /**
   * A visitor walks, fishes, takes the whole yield from a friend's eligible ripe plot or fruit tree: 'Pegar' (#191), and throws good
   * luck powder on a plant still growing (#359). Everything
   * else the owner would be offered stays, shown locked (#405, #439), so the rule is seen before any tap. Plots show
   * the one bubble their room state would give the owner, never the visitor's own doc.
   */
  private visitorTarget(target: Interactable, cell: Cell): Interactable {
    const p = this.parts
    if (target.target !== `zone:${ZONE_KIND.plot}`) return this.visitorPieceTarget(target)
    const plant = this.plots.plantLoot(cell)
    if (p.theftErrands && plant.isReady()) return p.theftErrands.target(plant)
    const growing = this.plots.luckyPlant(cell)
    if (p.luckErrands && growing.isReady()) return p.luckErrands.target(growing)
    const walk = target.actions.filter((action) => action === ACTION.walk)
    const shown = visitorPlotAction(this.plots.roomPlots()?.get(`${cell.u},${cell.v}`))
    return { ...target, actions: shown ? [...walk, shown] : walk }
  }

  /**
   * A piece's owner bubbles on a visit; the mailbox only offers "Cartas", so a friend's unread letters stay unseen, and
   * the Baú only opening, so how far it grew does too.
   */
  private visitorPieceTarget(target: Interactable): Interactable {
    const fruit = treeLoot(this.parts, target.pieceId)
    if (this.parts.theftErrands && fruit) return this.parts.theftErrands.target(fruit)
    const hidden: readonly ActionId[] = [ACTION.readLetter, ACTION.openGift, ACTION.growChest]
    return {
      ...target,
      actions: target.actions.filter((action) => !hidden.includes(action)),
    }
  }
}
