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

/** A row of colours to pick from: one swatch per variant, the chosen one rimmed, each answering a finger's size around it. */
export class ColourRow {
  private readonly cells: PickCell[]

  constructor(
    private readonly context: PanelContext,
    private readonly row: keyof typeof OPTION_VALUE,
    left: number,
    top: number,
    swatch: { width: number; gap: number },
  ) {
    const choices = context.draft.option(row)?.choices ?? []
    const reach = { x: swatch.gap / 2, y: SWATCH_REACH }
    this.cells = choices.map((choice, index) => {
      const box = { x: left + index * (swatch.width + swatch.gap), y: top, width: swatch.width, height: SWATCH_HEIGHT }
      const colour = OPTION_VALUE[row][choice]
      if (typeof colour !== 'number') throw new Error(`no colour sample for "${row}" "${choice}"`)
      const label = `${CHARACTER_OPTION_LABEL[row]}: ${choice}`
      return new PickCell(context.scene, box, label, colour, () => context.pick(row, index)).pressable(reach)
    })
    this.refresh()
  }

  refresh(): void {
    const chosen = this.context.draft.option(this.row)?.index
    this.cells.forEach((cell, index) => cell.setChosen(index === chosen))
  }
}

export const colourRowWidth = (count: number, swatch: { width: number; gap: number }): number =>
  count * (swatch.width + swatch.gap) - swatch.gap
