import { placePlotMark } from './plotSpace'
import { TILE_HEIGHT, TILE_WIDTH, tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { TAP_OUTLINE } from '../constants/interaction'
import { AREA_PREVIEW } from '../constants/workArea'
import type { Cell } from '../interaction/SoilPainter'
import { paintDiamondTexture } from '../work/workMarkTextures'

const CELL_CENTRE = 0.5
const NOTHING = 0
const HEX = 16
const HEX_DIGITS = 6

/** A cell of the outline: worked, or skipped (outside the garden, a wild in the way, already done, past the water). */
export interface PreviewCell extends Cell {
  skipped: boolean
}

/**
 * The outline of a work area on the ground before it lands (#401): the plots it will work in the tap outline's
 * look, the plots it will skip dimmed and dashed. Follows the cursor on PC and shows under the finger on a
 * phone; also flashes a new pick's shape under the farmer. A fixed pool, nothing made during play.
 */
export class AreaPreview {
  private readonly cells: Phaser.GameObjects.Image[] = []
  private readonly at = vec2()
  private flashing: Phaser.Time.TimerEvent | undefined
  private shownKey = ''

  constructor(private readonly scene: Phaser.Scene) {
    // The tap outline's look (a dark contour under a cream line), so it reads over the #154 water outlines.
    const shape = { width: TILE_WIDTH, height: TILE_HEIGHT, ...TAP_OUTLINE.cellShape }
    const colours = TAP_OUTLINE.colours
    paintDiamondTexture(scene, AREA_PREVIEW.key, shape, {
      colours,
      alpha: { ...TAP_OUTLINE.alpha, fill: AREA_PREVIEW.fillAlpha },
    })
    paintDiamondTexture(
      scene,
      AREA_PREVIEW.skippedKey,
      shape,
      {
        colours,
        alpha: {
          contour: TAP_OUTLINE.alpha.contour * AREA_PREVIEW.skippedAlpha,
          line: AREA_PREVIEW.skippedAlpha,
          fill: NOTHING,
        },
      },
      AREA_PREVIEW.dash,
    )
    drawSkipCross(scene, AREA_PREVIEW.skippedKey)
    for (let i = 0; i < AREA_PREVIEW.pool; i++) {
      this.cells.push(scene.add.image(0, 0, AREA_PREVIEW.key).setDepth(DEPTH.groundMarkers).setVisible(false))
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
      placePlotMark(this.scene, image, this.at, DEPTH.groundMarkers)
      image.setTexture(cell.skipped ? AREA_PREVIEW.skippedKey : AREA_PREVIEW.key)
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

/** Puts the skipped cell's small X in the middle of its texture: the contour first, the cream strokes over it. */
function drawSkipCross(scene: Phaser.Scene, key: string): void {
  const texture = scene.textures.get(key) as Phaser.Textures.CanvasTexture
  const context = texture.getContext()
  const { arm, stroke, contour } = AREA_PREVIEW.skipCross
  const centreX = TILE_WIDTH / 2
  const centreY = TILE_HEIGHT / 2
  const paint = (colour: number, alpha: number, grow: number): void => {
    context.globalAlpha = alpha
    context.fillStyle = `#${colour.toString(HEX).padStart(HEX_DIGITS, '0')}`
    for (let step = -arm; step < arm; step += stroke) {
      for (const side of [1, -1]) {
        const x = centreX + step * side - (side < 0 ? stroke : 0)
        context.fillRect(x - grow, centreY + step - grow, stroke + 2 * grow, stroke + 2 * grow)
      }
    }
  }
  paint(TAP_OUTLINE.colours.contour, TAP_OUTLINE.alpha.contour, contour)
  paint(TAP_OUTLINE.colours.line, TAP_OUTLINE.alpha.line, 0)
  context.globalAlpha = 1
  texture.refresh()
}
