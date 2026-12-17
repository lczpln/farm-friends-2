import { TILE_HEIGHT, TILE_WIDTH, tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { TAP_OUTLINE } from '../constants/interaction'
import { PAPER_INK } from '../constants/ui'
import { AREA_PREVIEW } from '../constants/workArea'
import type { Cell } from '../interaction/SoilPainter'
import { paintDiamondTexture } from '../work/workMarkTextures'
import { mixColour } from '../world/daylight'

const CELL_CENTRE = 0.5
const NOTHING = 0
const OPAQUE = 1

/** A cell of the outline: worked, or skipped (outside the garden, a wild in the way, already done, past the water). */
export interface PreviewCell extends Cell {
  skipped: boolean
}

/**
 * The outline of a work area on the ground before it lands (#401): the plots it will work in the light line of the
 * #154 outline, the plots it will skip dimmed and dashed. Follows the cursor on PC and shows under the finger on a
 * phone; also flashes a new pick's shape under the farmer. A fixed pool, nothing made during play.
 */
export class AreaPreview {
  private readonly cells: Phaser.GameObjects.Image[] = []
  private readonly at = vec2()
  private flashing: Phaser.Time.TimerEvent | undefined
  private shownKey = ''

  constructor(private readonly scene: Phaser.Scene) {
    const line = mixColour(PAPER_INK, TAP_OUTLINE.colours.line, AREA_PREVIEW.inkLightened)
    const shape = { width: TILE_WIDTH, height: TILE_HEIGHT, inset: 0, contour: 0, line: AREA_PREVIEW.line }
    const colours = { contour: line, line, fill: line }
    paintDiamondTexture(scene, AREA_PREVIEW.key, shape, {
      colours,
      alpha: { contour: NOTHING, line: OPAQUE, fill: AREA_PREVIEW.fillAlpha },
    })
    paintDiamondTexture(
      scene,
      AREA_PREVIEW.skippedKey,
      shape,
      { colours, alpha: { contour: NOTHING, line: AREA_PREVIEW.skippedAlpha, fill: NOTHING } },
      AREA_PREVIEW.dash,
    )
    for (let i = 0; i < AREA_PREVIEW.pool; i++) {
      this.cells.push(scene.add.image(0, 0, AREA_PREVIEW.key).setDepth(DEPTH.waterOutlines).setVisible(false))
    }
  }

  get isShown(): boolean {
    return this.cells[0]!.visible
  }

  /** The cells outlined now, skipped ones marked (scripted checks). */
  get shown(): string {
    return this.shownKey
  }

  /** Outlines these cells (a new set replaces the last). */
  show(cells: readonly PreviewCell[]): void {
    this.flashing?.remove()
    this.flashing = undefined
    this.shownKey = cells.map((c) => `${c.u},${c.v}${c.skipped ? '-' : ''}`).join(' ')
    this.cells.forEach((image, i) => {
      const cell = cells[i]
      image.setVisible(cell !== undefined)
      if (!cell) return
      tileToWorld(cell.u + CELL_CENTRE, cell.v + CELL_CENTRE, this.at)
      image.setPosition(this.at.x, this.at.y).setTexture(cell.skipped ? AREA_PREVIEW.skippedKey : AREA_PREVIEW.key)
    })
  }

  /** Shows the cells for a moment, then hides them (a new pick, under the farmer). */
  flash(cells: readonly PreviewCell[], ms: number): void {
    this.show(cells)
    this.flashing = this.scene.time.delayedCall(ms, () => this.hide())
  }

  hide(): void {
    this.flashing?.remove()
    this.flashing = undefined
    this.shownKey = ''
    for (const image of this.cells) image.setVisible(false)
  }
}
