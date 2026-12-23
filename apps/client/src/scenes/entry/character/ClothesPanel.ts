import { NO_ITEM_CHOICE } from '../../../character/CharacterDraft'
import { pickItems } from '../../../character/pickItems'
import { GARMENT_LABEL, NO_ITEM_LABEL, OPTION_VALUE } from '../../../constants/entry'
import {
  CLOTHES_STEP,
  CLOTHES_TABS,
  HEAD_SLOTS,
  PICTURE_FOCUS,
  type ClothesTab,
} from '../../../constants/characterPicker'
import { PickGrid, type PickItem } from '../../../ui/picker/PickGrid'
import { showsCards } from '../../../ui/picker/pickLayout'
import { ColourRow, colourRowWidth, type CharacterPanel, type PanelContext } from './CharacterPanel'

/** Step 3: a tab per place (CLOTHES_TABS), the open one's items in the grid and its colours at the paper's foot. */
export class ClothesPanel implements CharacterPanel {
  private readonly tab: ClothesTab
  private readonly items: PickGrid
  private readonly colours?: ColourRow

  constructor(private readonly context: PanelContext) {
    const { scene, pictures, draft, centreX, top, height, tab, pick } = context
    this.tab = CLOTHES_TABS[tab] ?? CLOTHES_TABS[0]!
    const { items: itemRow, colours } = this.tab
    const items = this.tabItems()
    this.items = new PickGrid(scene, pictures, items, {
      centreX,
      top: top + CLOTHES_STEP.gridTop,
      maxHeight: CLOTHES_STEP.gridHeight,
      cards: this.cards,
      cellHeight: this.tab.closeUpHeight,
      focus: showsCards(items.length, this.cards) ? PICTURE_FOCUS.whole : this.tab.focus,
      onPick: (index) => {
        if (itemRow && draft.option(itemRow)) pick(itemRow, index)
      },
    })
    if (!colours) return
    const count = draft.option(colours)?.choices.length ?? 0
    const swatch = count > CLOTHES_STEP.fewColours ? CLOTHES_STEP.narrowSwatch : CLOTHES_STEP.wideSwatch
    const left = Math.round(centreX - colourRowWidth(count, swatch) / 2)
    this.colours = new ColourRow(context, colours, left, top + height - CLOTHES_STEP.coloursFromFoot, swatch)
  }

  refresh(reveal = false): void {
    this.items.update(this.tabItems())
    if (reveal) this.items.showChosen()
    this.colours?.refresh()
  }

  private get cards(): boolean {
    return this.tab.closeUpHeight === undefined
  }

  private tabItems(): PickItem[] {
    const { title, items } = this.tab
    const labelOf = (choice: string) => `${title}: ${itemName(choice) ?? title}`
    const whole = pickItems(this.context.draft, items, labelOf)
    if (showsCards(whole.length, this.cards) || items === 'chapeu') return whole
    return pickItems(this.context.draft, items, labelOf, HEAD_SLOTS)
  }
}

/** The item's name, by which scripted checks press its cell. */
function itemName(choice: string): string | undefined {
  if (choice === NO_ITEM_CHOICE) return NO_ITEM_LABEL
  const hat = OPTION_VALUE.chapeu[choice]
  return GARMENT_LABEL[choice] ?? (typeof hat === 'string' ? hat : undefined)
}
