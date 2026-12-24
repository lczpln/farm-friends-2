import { CHARACTER_BODIES } from '@ff2/shared'
import { pickItems } from '../../../character/pickItems'
import { BODY_LABEL } from '../../../constants/entry'
import { BODY_STEP, PICK_CELL, PICTURE_FOCUS } from '../../../constants/characterPicker'
import { LABEL_FONT_KEY } from '../../../constants/ui'
import { addText } from '../../../ui/entryText'
import { PickCell } from '../../../ui/picker/PickCell'
import type { CharacterPanel, PanelContext } from './CharacterPanel'

/** Step 1 under the name field: the two bodies, each a big picture with its name. */
export class BodyPanel implements CharacterPanel {
  private readonly cells: PickCell[]

  constructor(private readonly context: PanelContext) {
    const { scene, centreX, top, draft, pick } = context
    const { cardWidth: width, cardHeight: height, cardGap, cardsTop, labelTop } = BODY_STEP
    const left = Math.round(centreX - (CHARACTER_BODIES.length * (width + cardGap) - cardGap) / 2)
    const items = pickItems(draft, 'corpo', (body) => BODY_LABEL[body as keyof typeof BODY_LABEL])
    this.cells = items.map((item, index) => {
      const box = { x: left + index * (width + cardGap), y: top + cardsTop, width, height }
      const cell = new PickCell(scene, box, item.label, PICK_CELL.face, () => pick('corpo', index)).pressable()
      addText(scene, box.x + width / 2, top + labelTop, LABEL_FONT_KEY, item.label)
      cell.showLook(context.pictures, item.look, { focus: PICTURE_FOCUS.body })
      return cell
    })
    this.refresh()
  }

  refresh(): void {
    const chosen = this.context.draft.option('corpo')?.index
    this.cells.forEach((cell, index) => cell.setChosen(index === chosen))
  }
}
