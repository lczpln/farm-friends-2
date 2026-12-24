import type Phaser from 'phaser'
import type { CharacterDraft, DraftRow } from '../../../character/CharacterDraft'
import { OPTION_VALUE, CHARACTER_OPTION_LABEL } from '../../../constants/entry'
import { SWATCH_HEIGHT, SWATCH_REACH } from '../../../constants/characterPicker'
import { PickCell } from '../../../ui/picker/PickCell'
import type { WearPictures } from '../../../ui/picker/WearPictures'

/** What a step's panel draws with: the scene, the character being made and where the paper lies. */
export interface PanelContext {
  scene: Phaser.Scene
  draft: CharacterDraft
  pictures: WearPictures
  /** The paper's left edge, top and middle on the screen, and its height. */
  left: number
  top: number
  centreX: number
  height: number
  /** The paper's open tab. */
  tab: number
  /** Picks a choice of a row: the farmer changes, sounds, and the panel is refreshed. */
  pick: (row: DraftRow, index: number) => void
}

/** The content of the paper on one step of character creation. */
export interface CharacterPanel {
  /** Shows the draft as it is now; `reveal` also scrolls to what is chosen (the dice may pick it out of view). */
  refresh(reveal?: boolean): void
}

/** How a row of colours is laid: a swatch's width and the gap beside it; `perRow` breaks it into rows `rowGap` apart. */
export interface SwatchLayout {
  width: number
  gap: number
  perRow?: number
  rowGap?: number
}

/** The colours to pick from: one swatch each, the chosen one rimmed, each answering a finger's size around it. */
export class ColourRow {
  private readonly cells: PickCell[]

  constructor(
    private readonly context: PanelContext,
    private readonly row: keyof typeof OPTION_VALUE,
    left: number,
    top: number,
    swatch: SwatchLayout,
  ) {
    const choices = context.draft.option(row)?.choices ?? []
    const { width, gap, perRow = choices.length, rowGap } = swatch
    const reach = { x: gap / 2, y: rowGap === undefined ? SWATCH_REACH : rowGap / 2 }
    this.cells = choices.map((choice, index) => {
      const x = left + (index % perRow) * (width + gap)
      const y = top + Math.floor(index / perRow) * (SWATCH_HEIGHT + (rowGap ?? 0))
      const box = { x, y, width, height: SWATCH_HEIGHT }
      const colour = OPTION_VALUE[row][choice]
      if (typeof colour !== 'number') throw new Error(`no colour sample for "${row}" "${choice}"`)
      const label = `${CHARACTER_OPTION_LABEL[row]}: ${choice}`
      return new PickCell(context.scene, box, label, colour, () => context.pick(row, index)).pressable(reach)
    })
    this.refresh()
  }

  setShown(shown: boolean): void {
    for (const cell of this.cells) cell.setShown(shown)
  }

  refresh(): void {
    const chosen = this.context.draft.option(this.row)?.index
    this.cells.forEach((cell, index) => cell.setChosen(index === chosen))
  }
}
