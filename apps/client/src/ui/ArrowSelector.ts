import type Phaser from 'phaser'
import { LABEL_FONT_KEY } from '../constants/ui'
import { ENTRY_SCENE } from '../constants/entryArt'
import { HUD_FONT_KEY, LAYOUT, OPTION_COUNTER } from '../constants/entry'
import { addIcon } from './icons'
import { addText, retext } from './entryText'
import { PictureButton } from './PictureButton'

const ARROW_LEFT_ICON = 'seta-esquerda'
const ARROW_RIGHT_ICON = 'seta-direita'

/**
 * One row of a paper options panel: its name on the left, then "< value >" with round wood buttons that step through
 * the choices (and wrap around), and under the value which choice it is of how many ("2/4", Lucas 2026-12-10).
 */
export class ArrowSelector {
  private readonly value: Phaser.GameObjects.BitmapText
  private readonly counter: Phaser.GameObjects.BitmapText
  private readonly valueX: number
  private index: number

  constructor(
    scene: Phaser.Scene,
    left: number,
    private readonly centreY: number,
    rowName: string,
    private readonly choices: readonly string[],
    startIndex: number,
    private readonly onChange: (index: number) => void,
  ) {
    this.index = startIndex
    addText(scene, left + LAYOUT.optionLabelX, centreY, LABEL_FONT_KEY, rowName, 0, 0.5)
    const valueX = left + LAYOUT.optionValueX
    this.valueX = valueX
    this.value = addText(scene, valueX, this.valueY, LABEL_FONT_KEY, choices[startIndex] ?? '', 0.5, 0.5)
    this.counter = addText(scene, valueX, this.counterY, HUD_FONT_KEY, '', 0.5, 0.5).setTint(OPTION_COUNTER.tint)
    this.showCounter()
    const arrow = (dx: number, icon: string, step: number) =>
      new PictureButton(
        scene,
        valueX + dx,
        centreY,
        ENTRY_SCENE.roundButton,
        `${rowName} ${step > 0 ? '>' : '<'}`,
        null,
        () => this.step(step),
        addIcon(scene, 0, 0, icon),
      )
    arrow(-LAYOUT.optionArrowOffset, ARROW_LEFT_ICON, -1)
    arrow(LAYOUT.optionArrowOffset, ARROW_RIGHT_ICON, 1)
  }

  /** Shows a choice picked elsewhere (the dice), without calling back. */
  show(index: number): void {
    this.index = index
    retext(this.value, this.choices[index] ?? '', this.valueX, this.valueY)
    this.showCounter()
  }

  private get valueY(): number {
    return this.centreY - OPTION_COUNTER.valueRise
  }

  private get counterY(): number {
    return this.centreY + OPTION_COUNTER.counterDrop
  }

  private showCounter(): void {
    retext(this.counter, `${this.index + 1}/${this.choices.length}`, this.valueX, this.counterY)
  }

  private step(by: number): void {
    const count = this.choices.length
    this.show((this.index + by + count) % count)
    this.onChange(this.index)
  }
}
