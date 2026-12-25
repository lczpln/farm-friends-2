import { tileToWorld, vec2, WILD_TOOL, wildSheetOf, type Vec2, type WildSpot } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { ICONS_KEY } from '../constants/entry'
import { ROCK_MARKS } from '../constants/wilds'
import { iconFrame } from '../ui/icons'

/** Whether a wild spot is a rock (the picareta's). */
export function isRockSpot(spot: WildSpot): boolean {
  return wildSheetOf(spot.frame)?.tool === WILD_TOOL.picareta
}

/** How strongly the gravel shows at this share of its day: whole at first, then stepping down to nothing at 1. */
export function rubbleStrength(age: number): number {
  const { rubbleWholeFor, rubbleFadeSteps } = ROCK_MARKS
  const left = (1 - age) / (1 - rubbleWholeFor)
  return Math.min(1, Math.max(0, Math.ceil(left * rubbleFadeSteps) / rubbleFadeSteps))
}

/**
 * What a rock shows between blows and after it breaks (critic 2026-12-11): a crack over its face that branches as it
 * nears breaking, so the player reads how many blows are left; and once broken, gravel on turned earth flat on the
 * ground ("I mined here"), which on the farm fades back to grass over a day (Lucas 2026-12-25).
 */
export class RockMarks {
  private readonly cracks = new Map<number, Phaser.GameObjects.Image>()
  private readonly rubble = new Map<number, Phaser.GameObjects.Image>()

  constructor(private readonly scene: Phaser.Scene) {}

  /**
   * Brings a rock's crack up to what stands now: `hits` blows struck on it, or null once broken. `hitsToBreak` is the
   * rock's own count when it is no wild thing of the farm (a mine rock, #181).
   */
  updateCrack(
    spot: WildSpot,
    stage: string | null,
    hits: number,
    rock: Phaser.GameObjects.Image,
    hitsToBreak?: number,
  ): void {
    const toBreak = stage === null ? undefined : (hitsToBreak ?? wildSheetOf(stage)?.hits)
    this.showCrack(spot, toBreak, hits, rock)
  }

  /** A rock's crack goes with it. */
  clearCrack(id: number): void {
    this.cracks.get(id)?.destroy()
    this.cracks.delete(id)
  }

  /** Shows the gravel where a rock broke, its foot at `position` (tiles), `strength` 1 fresh to 0 grass again. */
  showRubble(id: number, position: Vec2, strength = 1): void {
    let gravel = this.rubble.get(id)
    if (!gravel) {
      const foot = tileToWorld(position.x, position.y, vec2())
      gravel = this.scene.add
        .image(Math.round(foot.x), Math.round(foot.y), PIECES_ATLAS_KEY, ROCK_MARKS.rubbleFrame)
        .setDepth(DEPTH.flatPieces)
      this.rubble.set(id, gravel)
    }
    gravel.setAlpha(strength)
  }

  clearRubble(id: number): void {
    this.rubble.get(id)?.destroy()
    this.rubble.delete(id)
  }

  /** Clears the gravel of every rock not in `ids`. */
  keepRubble(ids: ReadonlySet<number>): void {
    for (const id of [...this.rubble.keys()]) if (!ids.has(id)) this.clearRubble(id)
  }

  private showCrack(spot: WildSpot, toBreak: number | undefined, hits: number, rock: Phaser.GameObjects.Image): void {
    const crack = this.cracks.get(spot.id)
    if (toBreak === undefined || hits <= 0) {
      crack?.setVisible(false)
      return
    }
    // Half the blows or more struck: the crack branches (racha-2), before that one line down the face (racha-1).
    const iconId = hits * 2 >= toBreak ? ROCK_MARKS.crackIcons[1] : ROCK_MARKS.crackIcons[0]
    const image = crack ?? this.scene.add.image(0, 0, ICONS_KEY)
    this.cracks.set(spot.id, image)
    const centre = rock.getCenter()
    image
      .setFrame(iconFrame(this.scene, iconId))
      .setPosition(Math.round(centre.x), Math.round(centre.y + rock.displayHeight * ROCK_MARKS.crackDrop))
      .setScale(Math.min(ROCK_MARKS.crackMaxScale, rock.displayHeight / ROCK_MARKS.crackFitPx))
      .setDepth(rock.depth + ROCK_MARKS.overRock)
      .setVisible(true)
  }
}
