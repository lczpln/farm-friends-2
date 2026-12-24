import { pickItems } from '../../../character/pickItems'
import { NO_ITEM_CHOICE, type CharacterDraft } from '../../../character/CharacterDraft'
import { CHARACTER_OPTION_LABEL, HAIR_STYLE_LABEL, NO_ITEM_LABEL, OPTION_VALUE } from '../../../constants/entry'
import { FACE_STEP, FACE_TABS, HEAD_DROP, SWATCH_HEIGHT } from '../../../constants/characterPicker'
import { LABEL_FONT_KEY } from '../../../constants/ui'
import { addText } from '../../../ui/entryText'
import { PickGrid, type PickItem } from '../../../ui/picker/PickGrid'
import { ColourRow, type CharacterPanel, type PanelContext } from './CharacterPanel'

/** The hat comes off every picture of this step: it would hide the cut. */
const HIDDEN = ['chapeu'] as const

/** The tabs of the places this body has. */
export const faceTabs = (draft: CharacterDraft) => FACE_TABS.filter(({ row }) => draft.option(row))

/** Step 2: every cut (or, on their tabs, every beard and pair of glasses) as a head in the grid, then the hair's colour (not under the glasses, which don't take it; Lucas 2026-12-24) and the skin. */
export class FacePanel implements CharacterPanel {
  private readonly tab: (typeof FACE_TABS)[number]
  private readonly heads: PickGrid
  private readonly colours: readonly ColourRow[]

  constructor(private readonly context: PanelContext) {
    const { scene, pictures, centreX, top, height, draft, tab, pick } = context
    const tabs = faceTabs(draft)
    this.tab = tabs[tab] ?? FACE_TABS[0]
    const { gridTop } = FACE_STEP
    this.heads = new PickGrid(scene, pictures, this.headItems(), {
      centreX,
      top: top + gridTop,
      maxHeight: height - gridTop - FACE_STEP.belowGrid - FACE_STEP.hairFromFoot,
      cards: false,
      focus: this.tab.focus - HEAD_DROP[draft.look().body],
      onPick: (index) => pick(this.tab.row, index),
    })
    const { hairSwatch, hairFromFoot, skinSwatch, skinFromFoot } = FACE_STEP
    this.colours = [
      ...(this.tab.hairColours ? [this.addColours('cabelo', hairFromFoot, hairSwatch)] : []),
      this.addColours('pele', skinFromFoot, skinSwatch),
    ]
  }

  refresh(reveal = false): void {
    this.heads.update(this.headItems())
    if (reveal) this.heads.showChosen()
    for (const row of this.colours) row.refresh()
  }

  private addColours(row: 'cabelo' | 'pele', fromFoot: number, swatch: { width: number; gap: number }): ColourRow {
    const { scene, left, top, height } = this.context
    const y = top + height - fromFoot
    addText(
      scene,
      left + FACE_STEP.labelLeft,
      y + SWATCH_HEIGHT / 2,
      LABEL_FONT_KEY,
      CHARACTER_OPTION_LABEL[row],
      0,
      0.5,
    )
    return new ColourRow(this.context, row, left + FACE_STEP.valueLeft, y, swatch)
  }

  private headItems(): PickItem[] {
    const { row } = this.tab
    const label = (choice: string) => `${CHARACTER_OPTION_LABEL[row]}: ${headName(row, choice)}`
    return pickItems(this.context.draft, row, label, HIDDEN)
  }
}

function headName(row: (typeof FACE_TABS)[number]['row'], choice: string): string {
  if (choice === NO_ITEM_CHOICE) return NO_ITEM_LABEL
  if (row === 'corte') return HAIR_STYLE_LABEL[choice] ?? choice
  return String(OPTION_VALUE[row][choice] ?? choice)
}
