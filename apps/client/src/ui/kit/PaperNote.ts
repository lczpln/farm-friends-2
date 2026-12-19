import type Phaser from 'phaser'
import { BUBBLE_FEEL } from '../../constants/interaction'
import { PaperLabel } from './PaperLabel'
import type { ScreenPoint } from './FlyingIcons'

/**
 * A word and an icon on paper over what the player touched ("Bolsa cheia", the pickaxe a rock asks for): shown where
 * the answer to the touch starts, held a moment, then gone (shrinking away like an action bubble when asked). One note
 * at a time: a new one moves it and starts its time again.
 */
export class PaperNote {
  private readonly label: PaperLabel
  private timer: Phaser.Time.TimerEvent | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly shrinks = false,
    depth?: number,
  ) {
    this.label = new PaperLabel(scene, depth)
  }

  get shownText(): string | null {
    return this.label.shownText
  }

  show(text: string, iconId: string, at: ScreenPoint, holdMs: number): void {
    this.label.showAt(text, at.x, at.y, iconId)
    this.timer?.remove()
    this.timer = this.scene.time.delayedCall(holdMs, () => {
      if (this.shrinks) this.label.shrinkAway(BUBBLE_FEEL.outMs, BUBBLE_FEEL.outScale)
      else this.label.hide()
    })
  }
}
