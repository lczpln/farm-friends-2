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

  constructor(scene: Phaser.Scene, centreX: number, centreY: number) {
    this.frame = scene.add.image(Math.round(centreX), Math.round(centreY), ENTRY_SCENE.loadingBarFrame)
    this.fill = scene.add.graphics()
  }

  set(progress: number): void {
    const left = this.frame.x - Math.floor(this.frame.width / 2) + FILL_INSET
    const top = this.frame.y - Math.floor(this.frame.height / 2) + FILL_INSET
    const innerWidth = this.frame.width - FILL_INSET * 2
    const innerHeight = this.frame.height - FILL_INSET * 2
    const width = Math.round(innerWidth * Math.min(Math.max(progress, 0), 1))
    this.fill.clear()
    if (width === 0) return
    this.fill.fillStyle(COLOUR.barFill, 1).fillRect(left, top, width, innerHeight)
    this.fill.fillStyle(COLOUR.barFillLight, 1).fillRect(left, top, width, HIGHLIGHT_ROWS)
  }

  destroy(): void {
    this.frame.destroy()
    this.fill.destroy()
  }
}
