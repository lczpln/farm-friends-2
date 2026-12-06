import type Phaser from 'phaser'
import { PAPER_PANEL_CORNER, PAPER_PANEL_KEY, UI_DEPTH } from '../constants/ui'

/** A paper panel of any size fixed to the screen: the paper texture stretched with its corners kept whole. */
export function addPaperSlice(
  scene: Phaser.Scene,
  width: number,
  height: number,
  depth: number = UI_DEPTH,
): Phaser.GameObjects.NineSlice {
  const c = PAPER_PANEL_CORNER
  return scene.add
    .nineslice(0, 0, PAPER_PANEL_KEY, undefined, width, height, c, c, c, c)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(depth)
}

/** Screen-fixed text on paper, placed by its top left on whole pixels (a half-pixel origin drops glyph columns). */
export function addScreenText(scene: Phaser.Scene, fontKey: string, text = ''): Phaser.GameObjects.BitmapText {
  return scene.add
    .bitmapText(0, 0, fontKey, text)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(UI_DEPTH + 1)
}
