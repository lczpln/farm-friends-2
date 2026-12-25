import { placePlotMark } from './plotSpace'
import { TILE_HEIGHT, TILE_WIDTH, tileKey, tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { WATER_OUTLINE, type CellOutlineLook } from '../constants/farm'
import { TAP_OUTLINE } from '../constants/interaction'
import { PAPER_INK } from '../constants/ui'
import type { Cell } from '../interaction/SoilPainter'
import { paintDiamondTexture } from '../work/workMarkTextures'
import { mixColour } from '../world/daylight'
import { keepOffFarmer } from '../world/depth'

const CELL_CENTRE = 0.5
const NOTHING = 0
const OPAQUE = 1

/**
 * The outlines on the plots that take water while the can is in hand (#154): one pooled diamond per cell, faded in
 * when its plot starts taking water (or the can comes out) and out when it is watered (or the can goes back).
 */
export class WaterOutlines {
  private readonly outlines = new Map<string, Phaser.GameObjects.Image>()
  private readonly shown = new Set<string>()
  private readonly at = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly look: CellOutlineLook = WATER_OUTLINE,
  ) {
    const line = mixColour(PAPER_INK, TAP_OUTLINE.colours.line, look.inkLightened)
    // Inside the cell only, so a wet plot never wears its neighbours' lines; two outlined neighbours put their lines
    // side by side, one full line on the edge they share.
    const shape = { width: TILE_WIDTH, height: TILE_HEIGHT, inset: 0, contour: 0, line: look.line }
    paintDiamondTexture(scene, look.key, shape, {
      colours: { contour: line, line, fill: line },
      alpha: { contour: NOTHING, line: OPAQUE, fill: look.fill },
    })
  }

  /** Cells outlined now (scripted checks). */
  get cells(): string[] {
    return [...this.shown]
  }

  /** Outlines exactly these cells: new ones fade in, the others fade out. */
  show(cells: readonly Cell[]): void {
    const wanted = new Set(cells.map((cell) => tileKey(cell.u, cell.v)))
    for (const key of this.shown) if (!wanted.has(key)) this.fadeOut(key)
    for (const cell of cells) {
      const key = tileKey(cell.u, cell.v)
      if (!this.shown.has(key)) this.fadeIn(key, cell)
    }
  }

  hide(): void {
    for (const key of this.shown) this.fadeOut(key)
  }

  /** Once a frame, where they draw over the crowns: none crosses the farmer, whose foot is at `foot` (world px). */
  keepOff(foot: Vec2): void {
    for (const outline of this.outlines.values()) {
      if (outline.visible) keepOffFarmer(outline, foot, this.look.depth)
    }
  }

  private fadeIn(key: string, cell: Cell): void {
    this.shown.add(key)
    const outline = this.outlineAt(key, cell)
    this.scene.tweens.killTweensOf(outline)
    outline.setVisible(true)
    this.scene.tweens.add({ targets: outline, alpha: OPAQUE, duration: this.look.fadeMs })
  }

  private fadeOut(key: string): void {
    this.shown.delete(key)
    const outline = this.outlines.get(key)
    if (!outline) return
    this.scene.tweens.killTweensOf(outline)
    this.scene.tweens.add({
      targets: outline,
      alpha: 0,
      duration: this.look.fadeMs,
      onComplete: () => outline.setVisible(false),
    })
  }

  private outlineAt(key: string, cell: Cell): Phaser.GameObjects.Image {
    tileToWorld(cell.u + CELL_CENTRE, cell.v + CELL_CENTRE, this.at)
    const outline =
      this.outlines.get(key) ??
      this.scene.add.image(this.at.x, this.at.y, this.look.key).setDepth(this.look.depth).setAlpha(0).setVisible(false)
    placePlotMark(this.scene, outline, this.at, this.look.depth)
    this.outlines.set(key, outline)
    return outline
  }
}
