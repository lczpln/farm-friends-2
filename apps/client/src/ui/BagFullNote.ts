import type Phaser from 'phaser'
import { BAG_FULL_NOTE } from '../constants/ui'
import { PaperNote } from './kit/PaperNote'
import type { ScreenPoint } from './kit/FlyingIcons'

/** "Bolsa cheia" on paper over what the player touched (#410), held a moment, then gone. */
export class BagFullNote {
  private readonly note: PaperNote

  constructor(scene: Phaser.Scene) {
    this.note = new PaperNote(scene)
  }

  get shownText(): string | null {
    return this.note.shownText
  }

  show(at: ScreenPoint): void {
    this.note.show(BAG_FULL_NOTE.text, BAG_FULL_NOTE.icon, at, BAG_FULL_NOTE.holdMs)
  }
}
