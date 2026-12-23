import Phaser from 'phaser'
import { PICKER_PANEL, PICK_TABS } from '../../constants/characterPicker'
import { MENU_SCENE } from '../../constants/entryArt'
import { BAG_SHEET, LABEL_FONT_KEY } from '../../constants/ui'
import { addText } from '../entryText'
import { addTabPaper, tabTop } from '../kit/tabPaper'
import { listButton } from '../liveButtons'

export interface PaperTabs {
  titles: readonly string[]
  open: number
  onTab: (index: number) => void
}

/**
 * The parchment on its wood frame, cut to size, with the Bolsa's folder tabs on top (Lucas 2026-12-23): closed ones
 * behind the frame, the open one one piece with the paper. No titles, no tabs.
 */
export function addPickPaper(
  scene: Phaser.Scene,
  box: { centreX: number; top: number; height: number },
  tabs: PaperTabs,
): void {
  const { width, border, woodCorner, paperCorner } = PICKER_PANEL
  const slice = (key: string, grow: number, corner: number) =>
    scene.add
      .nineslice(
        box.centreX,
        box.top - grow,
        key,
        undefined,
        width + 2 * grow,
        box.height + 2 * grow,
        corner,
        corner,
        corner,
        corner,
      )
      .setOrigin(0.5, 0)
  const names = tabs.titles.map((title) => addText(scene, 0, 0, LABEL_FONT_KEY, title, 0, 0.5))
  const papers = names.map((name, index) => addTab(scene, name, index, tabs))
  slice(MENU_SCENE.frame, border, woodCorner)
  slice(MENU_SCENE.paper, 0, paperCorner)
  const open = papers[tabs.open]
  if (open) scene.children.bringToTop(open)

  const frameTop = box.top - border
  const { gap, firstX } = BAG_SHEET.tab
  const tabsWidth = papers.reduce((sum, paper) => sum + paper.width + gap, -gap)
  const frameWidth = width + 2 * border
  // tabs that fill the frame are centred on it, clear of its corners
  let x = Math.round(box.centreX - frameWidth / 2 + Math.min(firstX, (frameWidth - tabsWidth) / 2))
  papers.forEach((paper, index) => {
    const isOpen = index === tabs.open
    const top = tabTop(scene, box.top, isOpen)
    paper.setPosition(x, top)
    const middle = top + Math.round((frameTop - tabTop(scene, box.top, true)) / 2)
    const name = names[index]!.setPosition(x + PICK_TABS.padding, middle)
    scene.children.bringToTop(name)
    x += paper.width + gap
  })
}

/** A tab as wide as its name; a closed one opens on a tap. */
function addTab(
  scene: Phaser.Scene,
  name: Phaser.GameObjects.BitmapText,
  index: number,
  { open, onTab }: PaperTabs,
): Phaser.GameObjects.NineSlice {
  const paper = addTabPaper(scene, index === open, Math.ceil(name.width) + 2 * PICK_TABS.padding)
  const press = () => onTab(index)
  paper.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.POINTER_UP, press)
  const unlist = listButton({
    label: name.text,
    get live() {
      return paper.active
    },
    bounds: () => paper.getBounds(),
    press,
  })
  paper.once(Phaser.GameObjects.Events.DESTROY, unlist)
  return paper
}
