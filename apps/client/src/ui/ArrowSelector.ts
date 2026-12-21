import type Phaser from 'phaser'
import { LABEL_FONT_KEY } from '../constants/ui'
import { ENTRY_SCENE } from '../constants/entryArt'
import { LAYOUT, OPTION_PIPS, SWATCH_EDGE } from '../constants/entry'
import { addIcon, iconFrame } from './icons'
import { addText, retext } from './entryText'
import { PictureButton } from './PictureButton'

const ARROW_LEFT_ICON = 'seta-esquerda'
const ARROW_RIGHT_ICON = 'seta-direita'

/**
 * One row of a paper options panel: its name on the left, then "< value >" with round wood buttons that step through
 * the choices (and wrap around), and under the value one pip per choice, the current one filled (Lucas 2026-12-10: show which of how many).
 */
export class ArrowSelector {
  private readonly value: Phaser.GameObjects.BitmapText
  private readonly pips: Phaser.GameObjects.Image[]
  private readonly valueX: number
  private index: number
  private readonly swatch?: Phaser.GameObjects.Rectangle
  private readonly valueWidth: number

  constructor(
    scene: Phaser.Scene,
    left: number,
    private readonly centreY: number,
    rowName: string,
    private readonly choices: readonly (string | number)[],
    startIndex: number,
    private readonly onChange: (index: number) => void,
    mode: 'regular' | 'style' | 'color' = 'regular',
  ) {
    this.index = startIndex
    const paired = mode === 'style' || mode === 'color'
    const hasSwatch = choices.some((choice) => typeof choice === 'number')
    // All swatches align under the same arrows, including rows paired with a garment selector.
    const offset = paired || hasSwatch ? LAYOUT.pairedArrowOffset : LAYOUT.optionArrowOffset
    this.valueWidth = 2 * (offset - LAYOUT.roundButtonHalf - LAYOUT.textInset)
    if (!paired) addText(scene, left + LAYOUT.optionLabelX, centreY, LABEL_FONT_KEY, rowName, 0, 0.5)
    const valueX =
      left + (mode === 'style' ? LAYOUT.pairedStyleX : hasSwatch ? LAYOUT.pairedColorX : LAYOUT.optionValueX)
    if (hasSwatch)
      this.swatch = scene.add
        .rectangle(valueX, this.valueY, LAYOUT.swatchWidth, LAYOUT.swatchHeight)
        .setStrokeStyle(LAYOUT.swatchEdge, SWATCH_EDGE)
    this.valueX = valueX
    this.value = addText(scene, valueX, this.valueY, LABEL_FONT_KEY, '', 0.5, 0.5)
    const firstPipX = valueX - ((choices.length - 1) * OPTION_PIPS.spacing) / 2
    this.pips = choices.map((_, i) =>
      addIcon(scene, firstPipX + i * OPTION_PIPS.spacing, this.pipsY, OPTION_PIPS.other),
    )
    this.show(startIndex)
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
    arrow(-offset, ARROW_LEFT_ICON, -1)
    arrow(offset, ARROW_RIGHT_ICON, 1)
  }

  /** Shows a choice picked elsewhere (the dice), without calling back. */
  show(index: number): void {
    this.index = index
    const choice = this.choices[index]
    const colour = typeof choice === 'number'
    this.swatch?.setVisible(colour)
    if (colour) this.swatch?.setFillStyle(choice)
    retext(this.value, typeof choice === 'string' ? choice : '', this.valueX, this.valueY)
    const scale = Math.min(1, this.valueWidth / Math.max(1, this.value.width))
    this.value.setScale(scale, Math.sqrt(scale))
    this.showPips()
  }

  private get valueY(): number {
    return this.centreY - OPTION_PIPS.valueRise
  }

  private get pipsY(): number {
    return this.centreY + OPTION_PIPS.pipsDrop
  }

  private showPips(): void {
    this.pips.forEach((pip, i) =>
      pip.setFrame(iconFrame(pip.scene, i === this.index ? OPTION_PIPS.current : OPTION_PIPS.other)),
    )
  }

  private step(by: number): void {
    const count = this.choices.length
    this.show((this.index + by + count) % count)
    this.onChange(this.index)
  }
}
