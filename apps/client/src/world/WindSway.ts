import Phaser from 'phaser'
import { WIND_LOOP_PREFIX } from '../constants/motion'

interface Swaying {
  sprite: Phaser.GameObjects.Sprite
  /** Its own calm speed (each loop is a little off the others, PieceLayer). */
  calm: number
}

/**
 * Crowns, bushes and grass sway faster in wind (#304): every piece playing a wind loop takes the weather's speed on
 * top of its own calm one. A grass tuft bent under a foot goes back to its sway at the same speed (GrassBends.wind).
 */
export class WindSway {
  private readonly swaying: Swaying[] = []
  private speed = 1

  constructor(pieces: readonly Phaser.GameObjects.Image[]) {
    for (const piece of pieces) {
      if (!(piece instanceof Phaser.GameObjects.Sprite)) continue
      if (!piece.anims.currentAnim?.key.startsWith(WIND_LOOP_PREFIX)) continue
      this.swaying.push({ sprite: piece, calm: piece.anims.timeScale })
    }
  }

  /** Sets the sway speed (1 = the drawn loop); does nothing while it stays the same. */
  setSpeed(speed: number): void {
    if (speed === this.speed) return
    this.speed = speed
    for (const { sprite, calm } of this.swaying) {
      if (sprite.anims.currentAnim?.key.startsWith(WIND_LOOP_PREFIX)) sprite.anims.timeScale = calm * speed
    }
  }
}
