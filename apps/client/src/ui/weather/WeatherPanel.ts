import type Phaser from 'phaser'
import { WEATHER_INSTRUMENTS } from '@ff2/shared'
import { SOUND } from '../../constants/audio'
import { MENU_SCENE, WEATHER_SHEET_ART, weatherFrameScene, weatherPaperScene } from '../../constants/entryArt'
import { WEATHER_LAYER, WEATHER_PANEL } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import { WoodSheet } from '../kit/WoodSheet'
import { WeatherRow } from './WeatherRow'
import { weatherLines, type WeatherPanelInput } from './weatherLines'

/** Where the panel hangs: from the clock's middle by a strap, its right edge at the HUD's. */
export interface WeatherPanelAnchor {
  clockX: number
  right: number
  top: number
}

/**
 * The weather panel a tap on the HUD clock drops (#306, owner 2026-12-16): a wood sheet hung from the clock by the
 * menu's wood strap, as the menu hangs from the medal (Lucas 2026-12-18; the X on the far corner, clear of it), with one row per weather instrument (ui/weather/weatherLines). Instruments the farm
 * does not have yet are faint one-line rows with a padlock and the Nível that opens them, so the panel shows what is
 * coming; the sheet is drawn per count of two-line rows, so it always fits them.
 */
export class WeatherPanel {
  private readonly sheet: WoodSheet
  private readonly strap: Phaser.GameObjects.Image
  private readonly rows: WeatherRow[]
  private readonly dividers: Phaser.GameObjects.Rectangle[]
  /** Each row's lines as shown now. */
  private lineCounts: number[] = []
  private anchor: WeatherPanelAnchor = { clockX: 0, right: 0, top: 0 }

  constructor(
    scene: Phaser.Scene,
    private readonly place: () => WeatherPanelAnchor,
    private readonly read: () => WeatherPanelInput,
    private readonly play: (id: string) => void,
    /** The clock rises over the dim while the panel is open (as the medal over the menu's). */
    private readonly onOpenChange: (open: boolean) => void,
  ) {
    this.sheet = new WoodSheet(scene, {
      layers: WEATHER_LAYER,
      frameKey: weatherFrameScene(0),
      paperKey: weatherPaperScene(0),
      border: WEATHER_PANEL.border,
      from: 'above',
      closeCorner: 'left',
      dimAlpha: WEATHER_PANEL.dimAlpha,
      layout: (x, y, alpha) => this.layout(x, y, alpha),
      onClose: () => {
        this.play(SOUND.close)
        this.onOpenChange(false)
      },
      onHidden: () => this.setContentVisible(false),
    })
    this.strap = scene.add
      .image(0, 0, MENU_SCENE.strap)
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + WEATHER_LAYER.strap)
    this.rows = WEATHER_INSTRUMENTS.map(
      (instrument, index) => new WeatherRow(scene, instrument, WEATHER_SHEET_ART.rowLines[index] ?? 1),
    )
    this.dividers = this.rows.slice(1).map(() =>
      scene.add
        .rectangle(0, 0, 1, WEATHER_PANEL.divider.width, WEATHER_PANEL.divider.colour)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + WEATHER_LAYER.content),
    )
    this.setContentVisible(false)
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  /** Open and done dropping in (scripted checks read a still panel). */
  get isSettled(): boolean {
    return this.sheet.isSettled
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.sheet.owns(gameObject)
  }

  /** Each row's text as shown, top to bottom (scripted checks). */
  get text(): string[][] {
    return this.rows.map((row) => row.text)
  }

  toggle(): void {
    if (this.isOpen) this.close()
    else this.open()
  }

  open(): void {
    if (this.isOpen) return
    this.refresh()
    this.setContentVisible(true)
    this.anchor = this.place()
    this.sheet.show({ x: this.anchor.right - this.sheet.frame.width, y: this.anchor.top })
    this.onOpenChange(true)
    this.play(SOUND.open)
  }

  close(): void {
    this.sheet.hide()
  }

  /** Reads the sky and the instruments again (a new hour, or new gauges, while it is open). */
  refresh(): void {
    const lines = weatherLines(this.read())
    lines.forEach((line, index) => this.rows[index]?.show(line))
    this.lineCounts = lines.map((line) => line.texts.length)
    const twoLines = this.lineCounts.filter((count) => count > 1).length
    this.sheet.setPictures(weatherFrameScene(twoLines), weatherPaperScene(twoLines))
    if (this.isOpen) {
      for (const row of this.rows) row.setVisible(true)
      this.sheet.layout()
    }
  }

  private setContentVisible(visible: boolean): void {
    this.strap.setVisible(visible)
    for (const row of this.rows) row.setVisible(visible)
    for (const divider of this.dividers) divider.setVisible(visible)
  }

  /** Lays the rows out with the frame's top left at (x, y), at the motion's fade. */
  private layout(x: number, y: number, alpha: number): void {
    const left = x + WEATHER_PANEL.border + WEATHER_PANEL.padding
    const right = x + this.sheet.frame.width - WEATHER_PANEL.border - WEATHER_PANEL.padding
    // The strap runs from under the clock into the frame's top, so the sheet hangs from it.
    this.strap.setPosition(this.anchor.clockX, y + WEATHER_PANEL.border).setAlpha(alpha)
    let top = y + WEATHER_PANEL.border + WEATHER_PANEL.padding
    this.rows.forEach((row, index) => {
      if (index > 0) {
        const divider = this.dividers[index - 1]
        divider
          ?.setPosition(left, top + Math.round((WEATHER_PANEL.rowGap - WEATHER_PANEL.divider.width) / 2))
          .setSize(right - left, WEATHER_PANEL.divider.width)
          .setAlpha(alpha)
        top += WEATHER_PANEL.rowGap
      }
      row.setTopLeft(left, top, right, alpha)
      top += WEATHER_PANEL.rowHeight(this.lineCounts[index] ?? 1)
    })
  }
}
