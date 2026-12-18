import { tileToWorld, vec2, WILD_TOOL, wildSheetOf, type WildSpot } from '@ff2/shared'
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

/**
 * What a rock shows between blows and after it breaks (critic 2026-12-11): a crack over its face that branches as it
 * nears breaking, so the player reads how many blows are left; and once broken, gravel on turned earth flat on the
 * ground until the rock comes back ("I mined here").
 */
export class RockMarks {
  private readonly cracks = new Map<number, Phaser.GameObjects.Image>()
  private readonly rubble = new Map<number, Phaser.GameObjects.Image>()

  constructor(private readonly scene: Phaser.Scene) {}

  /**
   * Brings one rock's marks up to what stands now: the rock with `hits` blows struck on it, or null once broken.
   * Gravel shows only while broken on an untilled cell so it never hides tilled soil or watering. `hitsToBreak` is the
   * rock's own count when it is no wild thing of the farm (a mine rock, #181).
   */
  update(
    spot: WildSpot,
    stage: string | null,
    hits: number,
    rock: Phaser.GameObjects.Image,
    tilled = false,
    hitsToBreak?: number,
  ): void {
    this.showRubble(spot, stage === null && !tilled)
    const toBreak = stage === null ? undefined : (hitsToBreak ?? wildSheetOf(stage)?.hits)
    this.showCrack(spot, toBreak, hits, rock)
  }

  /** A rock that grew by itself is gone (#147): its marks go with it. */
  clear(id: number): void {
    this.cracks.get(id)?.destroy()
    this.cracks.delete(id)
    this.rubble.get(id)?.destroy()
    this.rubble.delete(id)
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

  private showRubble(spot: WildSpot, show: boolean): void {
    const gravel = this.rubble.get(spot.id)
    if (!show) {
      gravel?.setVisible(false)
      return
    }
    if (gravel) {
      gravel.setVisible(true)
      return
    }
    const foot = tileToWorld(spot.position.x, spot.position.y, vec2())
    const image = this.scene.add
      .image(Math.round(foot.x), Math.round(foot.y), PIECES_ATLAS_KEY, ROCK_MARKS.rubbleFrame)
      .setDepth(DEPTH.flatPieces)
    this.rubble.set(spot.id, image)
  }
}
