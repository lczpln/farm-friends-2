import type Phaser from 'phaser'
import { BAG_FULL_NOTE } from '../constants/ui'
import { PaperLabel } from './kit/PaperLabel'
import type { ScreenPoint } from './kit/FlyingIcons'

/**
 * "Bolsa cheia" on paper over what the player touched (#410): shown where the answer to the touch starts, held a
 * moment, then gone. One note at a time: a new refusal moves it and starts its time again.
 */
export class BagFullNote {
  private readonly label: PaperLabel
  private timer: Phaser.Time.TimerEvent | undefined

  constructor(private readonly scene: Phaser.Scene) {
    this.label = new PaperLabel(scene)
  }

  get shownText(): string | null {
    return this.label.shownText
  }

  show(at: ScreenPoint): void {
    this.label.showAt(BAG_FULL_NOTE.text, at.x, at.y, BAG_FULL_NOTE.icon)
    this.timer?.remove()
    this.timer = this.scene.time.delayedCall(BAG_FULL_NOTE.holdMs, () => this.label.hide())
  }
}
