import { isPointInPolygon, rodOfDoc, ZONE_KIND, type GameMap, type PlayerDoc, type Vec2 } from '@ff2/shared'
import { CHARACTER_CYCLE } from '../constants/character'
import { ACTION_ICONS } from '../constants/interaction'
import type { Player } from '../entities/Player'
import type { ToolChip, ToolLook } from '../ui/hud/ToolChip'
import { FISHING_STATE, type FishingState } from './FishingSpot'

/** What a tap on the ground does with the rod in hand: another cast, or the rod goes back into the Bolsa. */
export type RodTap = 'cast' | 'putAway'

/** The rod in use as the tool chip shows it. */
export function rodLook(doc: PlayerDoc): ToolLook {
  const rod = rodOfDoc(doc)
  return { iconId: rod.id === 'bambu' ? ACTION_ICONS.fish : `ferramenta-vara-${rod.id}`, isRod: true }
}

export interface RodInHandParts {
  map: GameMap
  doc: () => PlayerDoc
  player: Player
  chip: ToolChip
}

/**
 * The rod between casts, the same wherever one fishes (Lucas 2026-12-30): it stays in the hand after a catch or an
 * escape, a tap on the water casts again with no bubbles, and a tap anywhere else puts it away.
 */
export class RodInHand {
  constructor(private readonly parts: RodInHandParts) {}

  get isHeld(): boolean {
    return this.parts.chip.holdsRod
  }

  /** Taken from the Bolsa, or ready again after a fish: the chip shows it. */
  hold(): void {
    this.parts.chip.show(rodLook(this.parts.doc()))
  }

  tapAt(tile: Vec2): RodTap {
    const isWater = this.parts.map.zones.some(
      (zone) => zone.kind === ZONE_KIND.water && isPointInPolygon(tile.x, tile.y, zone.area),
    )
    return isWater ? 'cast' : 'putAway'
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
