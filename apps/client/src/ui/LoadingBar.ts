import type Phaser from 'phaser'
import { COLOUR } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'

/** Inside the dark wood slot of the bar's frame. */
const FILL_INSET = 2
const HIGHLIGHT_ROWS = 1

/** The loading bar: a dark wood slot (atelier) filled with straw from the left, with a lighter top row. */
export class LoadingBar {
  private readonly frame: Phaser.GameObjects.Image
  private readonly fill: Phaser.GameObjects.Graphics
  private fillWidth = 0

  constructor(scene: Phaser.Scene, centreX: number, centreY: number) {
    this.frame = scene.add.image(Math.round(centreX), Math.round(centreY), ENTRY_SCENE.loadingBarFrame)
    this.fill = scene.add.graphics()
  }

  set(progress: number): void {
    const width = Math.round(this.innerWidth() * Math.min(Math.max(progress, 0), 1))
    this.fillWidth = width
    this.fill.clear()
    if (width === 0) return
    const left = this.innerLeft()
    const top = this.top() + FILL_INSET
    const innerHeight = this.frame.height - FILL_INSET * 2
    this.fill.fillStyle(COLOUR.barFill, 1).fillRect(left, top, width, innerHeight)
    this.fill.fillStyle(COLOUR.barFillLight, 1).fillRect(left, top, width, HIGHLIGHT_ROWS)
  }

  /** Where the straw ends now, in canvas px. */
  fillEdgeX(): number {
    return this.innerLeft() + this.fillWidth
  }

  /** Where the straw starts and where it ends when full, in canvas px. */
  innerLeft(): number {
    return this.frame.x - Math.floor(this.frame.width / 2) + FILL_INSET
  }

  innerRight(): number {
    return this.innerLeft() + this.innerWidth()
  }

  /** The frame's top edge, in canvas px. */
  top(): number {
    return this.frame.y - Math.floor(this.frame.height / 2)
  }

  destroy(): void {
    this.frame.destroy()
    this.fill.destroy()
  }

  private innerWidth(): number {
    return this.frame.width - FILL_INSET * 2
  }
}
