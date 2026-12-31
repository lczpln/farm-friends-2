import { type PlotView, tileToWorld, vec2, type Vec2, WORK_REACH_TILES } from '@ff2/shared'
import {
  ACTION,
  type ActionId,
  ACTIONS_BY_TARGET,
  GROUND_BUBBLE_LIFT_PX,
  WORK_STAND_TILES,
  ZONE_KIND,
} from '../../constants/interaction'
import type { Interactable } from '../../interaction/Interactable'
import type { Cell } from '../../interaction/SoilPainter'
import type { LuckyPlant } from '../LuckErrands'
import type { Loot } from '../TheftErrands'
import { takesLuck } from '../visitorRules'
import type { FarmTouchParts } from './FarmTouchParts'

/** The cell a tile point falls in. */
export const cellOf = (u: number, v: number): Cell => ({ u: Math.floor(u), v: Math.floor(v) })

/** The plots under a finger, in the garden or in the greenhouse he is in, and a friend's plants on them. */
export class PlotTouch {
  constructor(private readonly parts: FarmTouchParts) {}

  /** The cell of the garden, or of the greenhouse he is in, under a ground point. */
  cellAt({ x, y }: Vec2): Cell {
    const scale = this.parts.interior?.estufa?.scale ?? 1
    return cellOf(x / scale, y / scale)
  }

  /** What a tap on a plot picks out, in the garden or in the greenhouse. */
  plotAt({ u, v }: Cell): Interactable {
    const scale = this.parts.interior?.estufa?.scale ?? 1
    const middle = vec2(u + 0.5, v + 0.5)
    const anchor = tileToWorld(middle.x * scale, middle.y * scale, vec2())
    anchor.y -= GROUND_BUBBLE_LIFT_PX
    const target = `zone:${ZONE_KIND.plot}`
    const actions = [ACTION.walk, ...(ACTIONS_BY_TARGET[target] ?? [])]
    return { target, anchor, tile: middle, actions, outline: { cell: vec2(u, v) } }
  }

  /** A plot's bubbles: the actions that fit its state, and the crop standing there outlined with the cell. */
  plotTarget(target: Interactable, u: number, v: number): Interactable {
    const crop = this.parts.interior?.estufa ? this.parts.interior.estufa.imageOn(u, v) : this.parts.crops.imageOn(u, v)
    return {
      ...target,
      actions: this.parts.plots!.actionsAt(u, v, target.actions),
      outline: { ...target.outline, images: crop ? [crop] : [] },
    }
  }

  /** A friend's plant, which the visitor takes from the plot's edge. */
  plantLoot(cell: Cell): Loot {
    const { u, v } = cell
    return { ...this.friendsPlant(cell, ACTION.steal), isReady: () => this.parts.thefts()?.canTake(u, v) ?? false }
  }

  /** A friend's plant that the visitor may throw good luck powder on, from the same place. */
  luckyPlant(cell: Cell): LuckyPlant {
    const isReady = () => takesLuck(this.roomPlots()?.get(`${cell.u},${cell.v}`))
    return { ...this.friendsPlant(cell, ACTION.wishLuck), isReady }
  }

  private friendsPlant(cell: Cell, action: ActionId): Omit<LuckyPlant, 'isReady'> {
    const { interior, crops } = this.parts
    const { u, v } = cell
    const middle = vec2(u + 0.5, v + 0.5)
    const picture = () => (interior?.estufa ?? crops).imageOn(u, v)
    return {
      key: `plot:${u},${v}`,
      request: { u, v },
      place: { position: middle, reach: WORK_REACH_TILES, gap: WORK_STAND_TILES, isCell: true },
      picture,
      tapped: () => {
        const plot = this.plotAt(cell)
        const plant = picture()
        const outline = { ...plot.outline, images: plant ? [plant] : [] }
        return { ...plot, actions: [ACTION.walk, action], outline }
      },
    }
  }

  /** The room's plots, as a visitor sees the friend's farm. */
  roomPlots(): { get: (key: string) => PlotView | undefined } | undefined {
    if (this.parts.interior?.estufa) return this.parts.interior.estufa.visitor
    return (this.parts.room?.state as { plots?: { get: (key: string) => PlotView | undefined } } | undefined)?.plots
  }

  /** Whether the room says that a friend's good luck powder lies on this plot (#359), for the scripted checks. */
  isLucky(u: number, v: number): boolean {
    return this.roomPlots()?.get(`${u},${v}`)?.lucky ?? false
  }
}
