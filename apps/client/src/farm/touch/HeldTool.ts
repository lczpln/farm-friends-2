import {
  countOf,
  cropOfSeed,
  type FenceItemId,
  isTreeSeedId,
  treeForSapling,
  vec2,
  WATERING_CAN_CHARGES,
} from '@ff2/shared'
import { SOUND } from '../../constants/audio'
import { ACTION, ACTION_ICONS } from '../../constants/interaction'
import { SHOP_TEXT } from '../../constants/shop'
import { toolTierIcon } from '../../constants/wilds'
import { AREA_TOOL_OF } from '../../constants/workArea'
import { rodLook } from '../../fishing/RodInHand'
import type { ChosenAction } from '../../interaction/Interactable'
import type { ToolLook } from '../../ui/hud/ToolChip'
import { isSpent } from '../heldSpent'
import type { FarmTouchParts } from './FarmTouchParts'

/** What a tool taken from the Bolsa was chosen on (no bubble opened). */
const BAG_TARGET = 'bag'

/** What the farmer holds and its chip: a tool, a seed, the fence or the rod, from the bubble or the Bolsa until put away. */
export class HeldTool {
  /** The last action chosen in the bubbles (scripted checks). */
  lastAction: ChosenAction | undefined

  constructor(private readonly parts: FarmTouchParts) {}

  /**
   * A seed came out of the Bolsa (#150): the Bolsa closes, the seed is in the hand with its count on the chip,
   * and taps or drags work like the planting arc. The tree seed goes on grass, other seeds on plots.
   */
  holdSeed(seedId: string): void {
    const p = this.parts
    if (!p.plots || p.playBlocked()) return
    const unlockLevel = cropOfSeed(seedId)?.unlockLevel
    if (unlockLevel !== undefined && p.store.doc.progress.level < unlockLevel) {
      p.audio.play(SOUND.denied)
      p.toast.show(SHOP_TEXT.plantLocked(unlockLevel), seedId)
      return
    }
    p.bag.close()
    p.bubbles.close()
    p.workFlow.startGesture()
    p.walker.stopFollowing()
    const choice: ChosenAction = {
      target: BAG_TARGET,
      action: treeForSapling(seedId) || isTreeSeedId(seedId) ? ACTION.plantTree : ACTION.plant,
      tile: vec2(p.player.position.x, p.player.position.y),
      seedId,
    }
    this.lastAction = choice
    p.painter.hold(choice.action, choice.seedId)
    p.audio.play(SOUND.toolTaken)
    p.chip.show(this.toolLook(choice))
  }

  /** The decoration fence came out of the Bolsa: it stays in the hand, line after line, until put away. */
  holdFence(item: FenceItemId): void {
    const p = this.parts
    const laying = p.fence()?.laying
    if (!laying || p.playBlocked()) return
    p.bag.close()
    p.bubbles.close()
    p.painter.done()
    p.walker.stopFollowing()
    this.lastAction = undefined
    laying.hold(item)
    p.audio.play(SOUND.toolTaken)
    if (laying.look) p.chip.show(laying.look)
  }

  /** Whether the finger lays fence: it neither pans, nor opens bubbles, nor works the plots. */
  get laysFence(): boolean {
    return this.parts.fence()?.laying.isHolding ?? false
  }

  /** The rod comes out of the Bolsa, without starting a cast or a soil gesture. */
  makeRoomForRod(): void {
    const p = this.parts
    p.bag.close()
    p.bubbles.close()
    p.workFlow.startGesture()
    p.walker.stopFollowing()
    p.painter.done()
    this.lastAction = { target: BAG_TARGET, action: ACTION.fish, tile: vec2(p.player.position.x, p.player.position.y) }
  }

  /** The chip for the tool in hand changed under the farmer (water used, seeds left): show it again. */
  refreshToolChip(): void {
    const p = this.parts
    const fence = p.fence()?.laying.look
    if (fence) {
      if (p.chip.isShown) p.chip.show(fence)
      return
    }
    if (p.chip.isShown && this.lastAction) p.chip.show(this.toolLook(this.lastAction))
  }

  /** The tool goes away (its check, a tap where it can never work, or it ran out): the chip slides down with a sound. */
  putToolAway(): void {
    this.parts.interior?.coop.clear()
    const p = this.parts
    p.painter.done()
    p.fence()?.laying.drop()
    if (p.rod.isHeld) p.walker.cancelArrival()
    const tool = p.chip.putAway()
    p.area()?.hide()
    p.area()?.closeFan()
    p.costTag.hide()
    if (tool) p.feedback.emit('toolStowed', { iconId: tool.iconId, screenX: tool.x, screenY: tool.y })
  }

  /**
   * Each frame: seeds or a can that ran out put themselves away as if the player had (Lucas 2026-12-25), once the last of
   * the work is done and the server took it (a refused planting gives the seed back) and no finger is still painting.
   */
  putSpentAway(): void {
    const { painter, store, work, session, scene } = this.parts
    if (this.laysFence) {
      if (this.parts.fence()?.laying.isSpent && session.pendingCommands === 0) this.putToolAway()
      return
    }
    const { action, seedId } = painter
    if (!painter.isHolding || !isSpent({ action, seedId }, store.doc)) return
    if (scene.input.activePointer.isDown || session.pendingCommands > 0) return
    if (work.pending.some((job) => job.action === action)) return
    this.putToolAway()
  }

  putToolDown(): void {
    this.parts.interior?.coop.clear()
    const p = this.parts
    p.fence()?.laying.drop()
    p.painter.done()
    p.area()?.hide()
    p.area()?.closeFan()
    p.chip.hide()
    p.costTag.hide()
  }

  /** The chip for the tool in hand: the can and its water, a seed and how many are left, or the hoe. */
  toolLook(choice: ChosenAction): ToolLook {
    const doc = this.parts.store.doc
    if (choice.action === ACTION.fish) return rodLook(doc)
    if (choice.action === ACTION.water) {
      const max = WATERING_CAN_CHARGES[doc.tools.tiers.regador] ?? WATERING_CAN_CHARGES[0]!
      return {
        iconId: toolTierIcon('regador', doc.tools.tiers.regador),
        water: { left: doc.tools.canCharges, max },
        ...this.areaLook(choice),
      }
    }
    if (choice.seedId) {
      const count = countOf(doc.inventory, choice.seedId)
      return { iconId: choice.seedId, count }
    }
    const tool = AREA_TOOL_OF[choice.action]
    const iconId = tool ? toolTierIcon(tool, doc.tools.tiers[tool]) : ACTION_ICONS[choice.action]
    return { iconId, ...this.areaLook(choice) }
  }

  /** The hoe or the can from bronze shows its work area on the chip (#401). */
  private areaLook(choice: ChosenAction): Pick<ToolLook, 'area'> {
    if (!AREA_TOOL_OF[choice.action]) return {}
    const area = this.parts.area()?.slotShape(choice.action)
    return area ? { area } : {}
  }
}
