import { pickItems } from '../../../character/pickItems'
import { NO_ITEM_CHOICE } from '../../../character/CharacterDraft'
import { CHARACTER_OPTION_LABEL, HAIR_STYLE_LABEL, NO_ITEM_LABEL, OPTION_VALUE } from '../../../constants/entry'
import { FACE_STEP, PICK_CELL, PICK_GRID, PICTURE_FOCUS, SWATCH_HEIGHT } from '../../../constants/characterPicker'
import { LABEL_FONT_KEY } from '../../../constants/ui'
import { addText } from '../../../ui/entryText'
import { PickCell } from '../../../ui/picker/PickCell'
import { PickGrid, type PickItem } from '../../../ui/picker/PickGrid'
import { pickLayout } from '../../../ui/picker/pickLayout'
import { ColourRow, type CharacterPanel, type PanelContext } from './CharacterPanel'

/** The hat comes off every picture of this step: it would hide the cut. */
const HIDDEN = ['chapeu'] as const
/** Cuts that fit with no scroll: two rows of the grid. */
const ROWS_WITHOUT_SCROLL = 2

/** Step 2: every cut as a head in the grid, then the hair's colour, the skin and, for a body that has it, the beard. */
export class FacePanel implements CharacterPanel {
  private readonly cuts: PickGrid
  private readonly hair: ColourRow
  private readonly skin: ColourRow
  private readonly beards: PickCell[] = []

  constructor(private readonly context: PanelContext) {
    const { scene, pictures, centreX, left, top, draft, pick } = context
    const hasBeard = draft.option('barba') !== undefined
    const items = this.cutItems()
    const wholeHeight = pickLayout(items.length, false).height
    const scrolls = items.length > PICK_GRID.columns * ROWS_WITHOUT_SCROLL
    const room = scrolls
      ? { ...FACE_STEP.scrolling, ...(!hasBeard && { gridHeight: FACE_STEP.scrolling.tallGridHeight }) }
      : { ...FACE_STEP, gridTop: hasBeard ? FACE_STEP.gridTop : FACE_STEP.looseGridTop, gridHeight: wholeHeight }
    this.cuts = new PickGrid(scene, pictures, items, {
      centreX,
      top: top + room.gridTop,
      maxHeight: room.gridHeight,
      cards: false,
      focus: PICTURE_FOCUS.hair,
      onPick: (index) => pick('corte', index),
    })
    let rowTop = this.cuts.bottom + room.belowGrid
    const nextRow = (label: string, height: number) => {
      addText(scene, left + FACE_STEP.labelLeft, rowTop + height / 2, LABEL_FONT_KEY, label, 0, 0.5)
      const at = rowTop
      rowTop += room.rowHeight
      return at
    }
    const valueLeft = left + FACE_STEP.valueLeft
    const { hairSwatch, skinSwatch, beard } = FACE_STEP
    const hairTop = nextRow(CHARACTER_OPTION_LABEL.cabelo, SWATCH_HEIGHT)
    this.hair = new ColourRow(context, 'cabelo', valueLeft, hairTop, hairSwatch)
    this.skin = new ColourRow(
      context,
      'pele',
      valueLeft,
      nextRow(CHARACTER_OPTION_LABEL.pele, SWATCH_HEIGHT),
      skinSwatch,
    )
    if (hasBeard) {
      const y = nextRow(CHARACTER_OPTION_LABEL.barba, beard.height)
      this.beards = this.beardItems().map((item, index) => {
        const box = { x: valueLeft + index * (beard.width + beard.gap), y, width: beard.width, height: beard.height }
        return new PickCell(scene, box, item.label, PICK_CELL.face, () => pick('barba', index)).pressable()
      })
    }
    this.refresh()
  }

  refresh(reveal = false): void {
    this.cuts.update(this.cutItems())
    if (reveal) this.cuts.showChosen()
    this.hair.refresh()
    this.skin.refresh()
    if (this.beards.length === 0) return
    this.beardItems().forEach((item, index) =>
      this.beards[index]!.setChosen(item.chosen).showLook(this.context.pictures, item.look, PICTURE_FOCUS.beard),
    )
  }

  private cutItems(): PickItem[] {
    const named = (choice: string) => `${CHARACTER_OPTION_LABEL.corte}: ${HAIR_STYLE_LABEL[choice] ?? choice}`
    return pickItems(this.context.draft, 'corte', named, HIDDEN)
  }

  private beardItems(): PickItem[] {
    const name = (choice: string) => (choice === NO_ITEM_CHOICE ? NO_ITEM_LABEL : OPTION_VALUE.barba[choice])
    return pickItems(
      this.context.draft,
      'barba',
      (choice) => `${CHARACTER_OPTION_LABEL.barba}: ${name(choice)}`,
      HIDDEN,
    )
  }
}
