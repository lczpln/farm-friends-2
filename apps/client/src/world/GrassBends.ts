import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { GRASS_BENDS, GRASS_STEP_REACH_TILES, type GrassBend } from '../constants/motion'
import { addAtlasLoop } from './atlasLoop'
import { footReaches, leansRight } from './grassReach'
import { pieceNameOf } from './pieceName'

/** A world point where someone stands (world px). */
export interface Foot {
  x: number
  y: number
}

interface Tuft {
  sprite: Phaser.GameObjects.Sprite
  bend: GrassBend
  sway: string
  swaySpeed: number
  underFoot: boolean
}

/**
 * Grass tufts that bend when someone walks into them (Lucas 2026-12-10): a tuft leans away from the foot once, as the
 * foot arrives, then goes back to its wind sway. Looks only: nothing here touches the farm's state.
 */
export class GrassBends {
  private readonly tufts: Tuft[] = []
  /** The weather's sway speed (#304, WindSway): a bent tuft goes back to its sway at it. */
  wind = 1

  constructor(scene: Phaser.Scene, pieces: readonly Phaser.GameObjects.Image[]) {
    for (const piece of pieces) {
      const bend = GRASS_BENDS[pieceNameOf(piece)]
      if (!bend || !(piece instanceof Phaser.GameObjects.Sprite)) continue
      const sway = piece.anims.currentAnim?.key
      if (!sway) continue
      if (!addAtlasLoop(scene, PIECES_ATLAS_KEY, bend.right) || !addAtlasLoop(scene, PIECES_ATLAS_KEY, bend.left))
        continue
      this.tufts.push({ sprite: piece, bend, sway, swaySpeed: piece.anims.timeScale, underFoot: false })
    }
  }

  /** Bends each tuft a foot has just walked into. Call every frame with everyone's feet. */
  update(feet: readonly Foot[]): void {
    for (let i = 0; i < this.tufts.length; i++) {
      const tuft = this.tufts[i]!
      const { x, y } = tuft.sprite
      let foot: Foot | undefined
      for (let j = 0; j < feet.length; j++) {
        const at = feet[j]!
        if (footReaches(at.x - x, at.y - y, GRASS_STEP_REACH_TILES)) {
          foot = at
          break
        }
      }
      if (foot && !tuft.underFoot) this.bend(tuft, foot)
      tuft.underFoot = foot !== undefined
    }
  }

  private bend(tuft: Tuft, foot: Foot): void {
    const key = leansRight(tuft.sprite.x, foot.x) ? tuft.bend.right : tuft.bend.left
    tuft.sprite.off(Phaser.Animations.Events.ANIMATION_COMPLETE).play({ key, timeScale: 1 })
    tuft.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
      tuft.sprite.play({ key: tuft.sway, timeScale: tuft.swaySpeed * this.wind }),
    )
  }
}
