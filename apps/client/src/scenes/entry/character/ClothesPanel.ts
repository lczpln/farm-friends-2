import { NO_ITEM_CHOICE } from '../../../character/CharacterDraft'
import { pickItems } from '../../../character/pickItems'
import { GARMENT_LABEL, NO_ITEM_LABEL, OPTION_VALUE } from '../../../constants/entry'
import {
  CLOTHES_STEP,
  CLOTHES_TABS,
  HEAD_SLOTS,
  PICK_CELL,
  PICTURE_FOCUS,
  type ClothesTab,
} from '../../../constants/characterPicker'
import { LABEL_FONT_KEY } from '../../../constants/ui'
import { addText } from '../../../ui/entryText'
import { PickCell } from '../../../ui/picker/PickCell'
import { PickGrid, type PickItem } from '../../../ui/picker/PickGrid'
import { showsCards } from '../../../ui/picker/pickLayout'
import { ColourRow, colourRowWidth, type CharacterPanel, type PanelContext } from './CharacterPanel'

/** Step 3: a tab per place (CLOTHES_TABS), the open one's items in the grid and its colours at the paper's foot. */
export class ClothesPanel implements CharacterPanel {
  private readonly tab: ClothesTab
  private readonly items: PickGrid
  private readonly colours?: ColourRow

  constructor(
    private readonly context: PanelContext,
    openTab: number,
    onTab: (index: number) => void,
  ) {
    const { scene, pictures, draft, centreX, top, pick } = context
    this.tab = CLOTHES_TABS[openTab] ?? CLOTHES_TABS[0]!
    this.addTabs(openTab, onTab)
    const { items: itemRow, colours } = this.tab
    const items = this.tabItems()
    this.items = new PickGrid(scene, pictures, items, {
      centreX,
      top: top + CLOTHES_STEP.gridTop,
      maxHeight: CLOTHES_STEP.gridHeight,
      focus: showsCards(items.length) ? PICTURE_FOCUS.whole : this.tab.focus,
      onPick: (index) => {
        if (itemRow && draft.option(itemRow)) pick(itemRow, index)
      },
    })
    if (!colours) return
    const count = draft.option(colours)?.choices.length ?? 0
    const swatch = count > CLOTHES_STEP.fewColours ? CLOTHES_STEP.narrowSwatch : CLOTHES_STEP.wideSwatch
    const left = Math.round(centreX - colourRowWidth(count, swatch) / 2)
    this.colours = new ColourRow(context, colours, left, top + CLOTHES_STEP.coloursTop, swatch)
  }

  refresh(reveal = false): void {
    this.items.update(this.tabItems())
    if (reveal) this.items.showChosen()
    this.colours?.refresh()
  }

  private tabItems(): PickItem[] {
    const { title, items } = this.tab
    const labelOf = (choice: string) => `${title}: ${itemName(choice) ?? title}`
    const whole = pickItems(this.context.draft, items, labelOf)
    if (showsCards(whole.length) || items === 'chapeu') return whole
    return pickItems(this.context.draft, items, labelOf, HEAD_SLOTS)
  }

  private addTabs(openTab: number, onTab: (index: number) => void): void {
    const { scene, centreX, top } = this.context
    const { tabsTop, tabHeight: height, tabPadding, tabGap } = CLOTHES_STEP
    const y = top + tabsTop
    const names = CLOTHES_TABS.map(({ title }) => addText(scene, 0, 0, LABEL_FONT_KEY, title, 0, 0.5))
    const widths = names.map((name) => Math.ceil(name.width) + 2 * tabPadding)
    let x = Math.round(centreX - (widths.reduce((sum, width) => sum + width + tabGap, 0) - tabGap) / 2)
    names.forEach((name, index) => {
      const width = widths[index]!
      const open = index === openTab
      const face = open ? PICK_CELL.tabChosenFace : PICK_CELL.tabFace
      new PickCell(scene, { x, y, width, height }, name.text, face, () => onTab(index)).setChosen(open).pressable()
      name.setPosition(x + tabPadding, y + height / 2)
      x += width + tabGap
    })
    for (const name of names) scene.children.bringToTop(name)
  }
}

/** The item's name, by which scripted checks press its cell. */
function itemName(choice: string): string | undefined {
  if (choice === NO_ITEM_CHOICE) return NO_ITEM_LABEL
  const hat = OPTION_VALUE.chapeu[choice]
  return GARMENT_LABEL[choice] ?? (typeof hat === 'string' ? hat : undefined)
}
