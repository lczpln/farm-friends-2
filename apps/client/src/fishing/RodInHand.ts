import { isPointInPolygon, isRodItem, rodOfDoc, ZONE_KIND, type GameMap, type PlayerDoc, type Vec2 } from '@ff2/shared'
import { CHARACTER_CYCLE } from '../constants/character'
import { ROD } from '../constants/fishing'
import { ACTION_ICONS } from '../constants/interaction'
import type { Player } from '../entities/Player'
import type { ToolChip, ToolLook } from '../ui/hud/ToolChip'
import { FISHING_STATE, type FishingState } from './FishingSpot'

/** The rod in use as the tool chip shows it. */
export function rodLook(doc: PlayerDoc): ToolLook {
  const rod = rodOfDoc(doc)
  return { iconId: rod.id === 'bambu' ? ACTION_ICONS.fish : `ferramenta-vara-${rod.id}`, isRod: true }
}

/** What the rod needs of its map. Nothing here is optional, so no map can leave a part of it out. */
export interface RodInHandParts {
  map: GameMap
  doc: () => PlayerDoc
  player: Player
  chip: ToolChip
  /** Goes to the bank by the water tapped (tiles) and casts. */
  cast: (water: Vec2) => void
  /** The rod goes back into the Bolsa. */
  putAway: () => void
  /** The rod comes out of the Bolsa: the sheet closes and what else was in hand goes. */
  makeRoom: () => void
}

/**
 * The rod between casts, the same wherever one fishes (Lucas 2026-12-30): it stays in the hand after a catch or an
 * escape, a tap on the water casts again with no bubbles, and a tap anywhere else puts it away. `FishingSpot` asks for
 * one and drives it, and `listenForFishingTaps` gives it the taps: a scene has nothing of this to remember.
 */
export class RodInHand {
  constructor(private readonly parts: RodInHandParts) {}

  get isHeld(): boolean {
    return this.parts.chip.holdsRod
  }

  /** The rod's tip in world px on the frame on show, or undefined while the sheet has none (the line then leaves the hand). */
  get tip(): { x: number; y: number } | undefined {
    return this.parts.player.pointOf(ROD.tipPoint)
  }

  /** Ready again after a fish: the chip shows it. */
  hold(): void {
    this.parts.chip.show(rodLook(this.parts.doc()))
  }

  /** Something of the Bolsa was put in use: a rod goes to the hand, a bait does not. */
  equipped(itemId: string): void {
    if (!isRodItem(itemId)) return
    this.parts.makeRoom()
    this.hold()
  }

  /** A tap on the ground (tiles) with the rod in hand; `isFooting` says something to walk on lies over the water there. */
  tap(tile: Vec2, isFooting = false): void {
    const { map, cast, putAway } = this.parts
    const isWater = map.zones.some(
      (zone) => zone.kind === ZONE_KIND.water && isPointInPolygon(tile.x, tile.y, zone.area),
    )
    if (isWater && !isFooting) cast({ x: tile.x, y: tile.y })
    else putAway()
  }

  /** The farmer with the rod (#420): casts, holds it out, hauls while a fish fights, rests. */
  pose(state: FishingState): void {
    const { player, chip } = this.parts
    if (state === FISHING_STATE.casting) {
      chip.hide()
      player.startWorkThen(CHARACTER_CYCLE.cast, CHARACTER_CYCLE.fish)
    } else if (state === FISHING_STATE.fighting) player.loopWork(CHARACTER_CYCLE.reel)
    else if (state === FISHING_STATE.reeling) player.loopWork(CHARACTER_CYCLE.fish)
    else if (state === FISHING_STATE.idle) player.endWork()
  }
}
