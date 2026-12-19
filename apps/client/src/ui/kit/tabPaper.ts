import type Phaser from 'phaser'
import { HUD_SCENE } from '../../constants/entryArt'
import { BAG_SHEET } from '../../constants/ui'

const OPEN_TAB_FRAME = 'aberta'

/** A tab joins the sheet by covering just its top line. Closed tabs sit behind the paper. */
export function tabTop(scene: Phaser.Scene, paperY: number, open: boolean): number {
  const { footRows, closedDrop } = BAG_SHEET.tab
  const height = scene.textures.get(HUD_SCENE.sheetTab).getSourceImage().height
  return paperY + 1 - (height - footRows) + (open ? 0 : closedDrop)
}

/** The Bolsa, Baú and Correio share the rounded tab. Only an open tab loses its bottom edge. */
export function addTabPaper(scene: Phaser.Scene, open: boolean, width?: number): Phaser.GameObjects.NineSlice {
  const { corner, closedTint, footRows } = BAG_SHEET.tab
  const texture = scene.textures.get(HUD_SCENE.sheetTab)
  const source = texture.getSourceImage()
  const height = source.height - (open ? footRows : 0)
  if (open && !texture.has(OPEN_TAB_FRAME)) texture.add(OPEN_TAB_FRAME, 0, 0, 0, source.width, height)
  const paper = scene.add
    .nineslice(
      0,
      0,
      HUD_SCENE.sheetTab,
      open ? OPEN_TAB_FRAME : '__BASE',
      width ?? source.width,
      height,
      corner,
      corner,
      0,
      0,
    )
    .setOrigin(0, 0)
    .setScrollFactor(0)
  return open ? paper : paper.setTint(closedTint)
}
