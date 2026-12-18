import type Phaser from 'phaser'
import type { WeatherInstrument } from '@ff2/shared'
import { ICONS_KEY } from '../../constants/entry'
import { WEATHER_LAYER, WEATHER_PANEL } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addScreenText } from '../paperSlice'
import type { InstrumentLine } from './weatherLines'

/** The padlock beside a locked line's Nível (#308). */
const LOCK_ICON = 'cadeado'

/**
 * One instrument on the weather panel: its icon at the left, then its lines, each a label with its value at the
 * paper's right edge. An instrument the farm does not have yet is faint, with a padlock before its Nível.
 */
export class WeatherRow {
  private readonly icon: Phaser.GameObjects.Image
  private readonly lock: Phaser.GameObjects.Image
  private readonly labels: Phaser.GameObjects.BitmapText[]
  private readonly values: Phaser.GameObjects.BitmapText[]
  private line: InstrumentLine | undefined

  constructor(scene: Phaser.Scene, instrument: WeatherInstrument, lines: number) {
    const depth = UI_DEPTH + WEATHER_LAYER.content
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, instrument))
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth)
    this.lock = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, LOCK_ICON))
      .setOrigin(1, 0.5)
      .setScale(WEATHER_PANEL.lockScale)
      .setScrollFactor(0)
      .setDepth(depth)
    const texts = () => Array.from({ length: lines }, () => addScreenText(scene, LABEL_FONT_KEY).setDepth(depth))
    this.labels = texts()
    this.values = texts()
  }

  /** What the row says now. */
  show(line: InstrumentLine): void {
    this.line = line
    this.labels.forEach((label, index) => label.setText(line.texts[index]?.label ?? ''))
    this.values.forEach((value, index) => value.setText(line.texts[index]?.value ?? ''))
  }

  /** The row's text as shown, one line per entry (scripted checks read it). */
  get text(): string[] {
    return this.labels
      .map((label, index) => `${label.text} ${this.values[index]?.text ?? ''}`.trim())
      .filter((line) => line.length > 0)
  }

  setVisible(visible: boolean): void {
    for (const part of this.parts()) part.setVisible(visible)
    this.lock.setVisible(visible && this.line?.locked === true)
  }

  /** Lays the row out from its top left to the paper's inner right edge, at the sheet's fade. */
  setTopLeft(left: number, top: number, right: number, height: number, alpha: number): void {
    const faded = alpha * (this.line?.locked ? WEATHER_PANEL.lockedAlpha : 1)
    this.icon.setPosition(left, top + Math.round((height - WEATHER_PANEL.icon) / 2)).setAlpha(faded)
    const textLeft = left + WEATHER_PANEL.icon + WEATHER_PANEL.gap
    const shown = this.labels.filter((label) => label.text.length > 0).length
    // The lines sit in the middle of the row's height.
    let lineTop = top + Math.round((height - shown * WEATHER_PANEL.line) / 2)
    this.labels.forEach((label, index) => {
      const value = this.values[index]
      if (!value) return
      const textTop = lineTop + Math.round((WEATHER_PANEL.line - label.height) / 2)
      label.setPosition(textLeft, textTop).setAlpha(faded)
      value.setPosition(right - value.width, textTop).setAlpha(faded)
      if (index === 0) this.lock.setPosition(value.x - WEATHER_PANEL.gap, lineTop + WEATHER_PANEL.line / 2)
      lineTop += WEATHER_PANEL.line
    })
    this.lock.setAlpha(faded)
  }

  private parts(): Phaser.GameObjects.Components.Visible[] {
    return [this.icon, ...this.labels, ...this.values]
  }
}
