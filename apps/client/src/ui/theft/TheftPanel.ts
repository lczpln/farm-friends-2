import Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { ICONS_KEY } from '../../constants/entry'
import { MENU_SCENE, weatherFrameScene, weatherPaperScene } from '../../constants/entryArt'
import { MENU, WEATHER_LAYER, WEATHER_PANEL } from '../../constants/hud'
import { THEFT_ICON, THEFT_LIMIT_PIP, THEFT_PANEL, THEFT_TEXT } from '../../constants/theft'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { WoodSheet } from '../kit/WoodSheet'
import { addScreenText } from '../paperSlice'
import { ensurePipTexture } from '../kit/Pip'
import { theftFooter, theftRows, type TheftCounts, type TheftRow } from './theftCounts'

/** Where the panel hangs: from the theft tag's icon by a strap, its left edge at the HUD's. */
export interface TheftPanelAnchor {
  iconX: number
  left: number
  top: number
}

/**
 * The day's theft counts in full (#651, Lucas 2026-12-23): a tap on the thief tag drops a wood sheet hung from its icon
 * by the menu's strap, like the weather panel, whose frame it shares. A title, one line per count with its number on
 * the right, and when they start over.
 */
export class TheftPanel {
  private readonly sheet: WoodSheet
  private readonly strap: Phaser.GameObjects.Image
  private readonly icon: Phaser.GameObjects.Image
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly footer: Phaser.GameObjects.BitmapText
  private readonly labels: Phaser.GameObjects.BitmapText[]
  private readonly numbers: Phaser.GameObjects.BitmapText[]
  private readonly rules: Phaser.GameObjects.Rectangle[]
  /** The padlock before a full line's count, the thief disc's own. */
  private readonly locks: Phaser.GameObjects.Image[]
  private rows: readonly TheftRow[] = []
  private anchor: TheftPanelAnchor = { iconX: 0, left: 0, top: 0 }

  constructor(
    scene: Phaser.Scene,
    private readonly place: () => TheftPanelAnchor,
    private readonly play: (id: string) => void,
    /** The tag rises over the dim while the panel is open. */
    private readonly onOpenChange: (open: boolean) => void,
  ) {
    this.sheet = new WoodSheet(scene, {
      layers: WEATHER_LAYER,
      frameKey: weatherFrameScene(0),
      paperKey: weatherPaperScene(0),
      border: WEATHER_PANEL.border,
      from: 'above',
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
    const depth = UI_DEPTH + WEATHER_LAYER.content
    const ink = (text = '') =>
      addScreenText(scene, LABEL_FONT_KEY, text)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(MENU.card.ink)
        .setDepth(depth)
    this.icon = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, THEFT_ICON)).setScrollFactor(0).setDepth(depth)
    this.title = ink(THEFT_TEXT.panelTitle)
    this.footer = ink(THEFT_TEXT.footer.startsOver).setCenterAlign()
    this.labels = Array.from({ length: THEFT_PANEL.maxRows }, () => ink())
    this.numbers = Array.from({ length: THEFT_PANEL.maxRows }, () => ink())
    for (const look of Object.values(THEFT_LIMIT_PIP)) ensurePipTexture(scene, look)
    this.locks = Array.from({ length: THEFT_PANEL.maxRows }, () =>
      scene.add.image(0, 0, THEFT_LIMIT_PIP.blocked.key).setScrollFactor(0).setDepth(depth),
    )
    this.rules = Array.from({ length: THEFT_PANEL.maxRows }, () =>
      scene.add
        .rectangle(0, 0, 1, WEATHER_PANEL.divider.width, WEATHER_PANEL.divider.colour)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depth),
    )
    this.setContentVisible(false)
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.sheet.owns(gameObject)
  }

  toggle(): void {
    if (this.isOpen) return this.close()
    this.anchor = this.place()
    this.sheet.show({ x: this.anchor.left, y: this.anchor.top })
    this.setContentVisible(true)
    this.sheet.layout()
    this.onOpenChange(true)
    this.play(SOUND.open)
  }

  close(): void {
    this.sheet.hide()
  }

  /** The counts to read; an open panel follows them live. */
  set(counts: TheftCounts): void {
    const rows = theftRows(counts)
    const same = (row: TheftRow, i: number) => row.used === this.rows[i]!.used && row.most === this.rows[i]!.most
    if (rows.length === this.rows.length && rows.every(same)) return
    this.rows = rows
    const footer = theftFooter(counts)
    this.footer.setText(footer)
    // The weather's papers grow by a line at a time, so a footer of two lines gets the next one.
    const paper = footer.split('\n').length - 1
    this.sheet.setPictures(weatherFrameScene(paper), weatherPaperScene(paper))
    rows.forEach(({ label, used, most, limit }, i) => {
      const ink = limit ? THEFT_PANEL.limitInk[limit] : MENU.card.ink
      this.labels[i]!.setText(label).setTint(ink)
      this.numbers[i]!.setText(`${used}/${most}`).setTint(ink)
      if (limit) this.locks[i]!.setTexture(THEFT_LIMIT_PIP[limit].key)
    })
    if (this.isOpen) {
      this.setContentVisible(true)
      this.sheet.layout()
    }
  }

  private setContentVisible(visible: boolean): void {
    for (const part of [this.strap, this.icon, this.title, this.footer]) part.setVisible(visible)
    for (const list of [this.labels, this.numbers, this.rules]) {
      list.forEach((part, i) => part.setVisible(visible && i < this.rows.length))
    }
    this.locks.forEach((lock, i) => lock.setVisible(visible && !!this.rows[i]?.limit))
  }

  private layout(x: number, y: number, alpha: number): void {
    const { border, padding } = WEATHER_PANEL
    const left = x + border + padding
    const right = x + this.sheet.frame.width - border - padding
    this.strap.setPosition(this.anchor.iconX, y + border).setAlpha(alpha)
    let top = y + border + padding
    const head = Math.max(this.icon.height, this.title.height)
    this.icon.setPosition(left + this.icon.width / 2, Math.round(top + head / 2)).setAlpha(alpha)
    this.title
      .setPosition(left + this.icon.width + THEFT_PANEL.gap, Math.round(top + (head - this.title.height) / 2))
      .setAlpha(alpha)
    top += head
    this.rows.forEach((_, i) => {
      const label = this.labels[i]!
      const count = this.numbers[i]!
      this.rules[i]!.setPosition(left, top + Math.round(THEFT_PANEL.gap / 2))
        .setSize(right - left, WEATHER_PANEL.divider.width)
        .setAlpha(alpha)
      top += THEFT_PANEL.gap
      const textTop = Math.round(top + (THEFT_PANEL.row - label.height) / 2)
      label.setPosition(left, textTop).setAlpha(alpha)
      count.setPosition(Math.round(right - count.width), textTop).setAlpha(alpha)
      const lock = this.locks[i]!
      const lockX = Math.round(count.x - THEFT_PANEL.gap - lock.width / 2)
      lock.setPosition(lockX, Math.round(top + THEFT_PANEL.row / 2)).setAlpha(alpha)
      top += THEFT_PANEL.row
    })
    const bottom = y + this.sheet.frame.height - border - padding
    this.footer
      .setPosition(Math.round((left + right - this.footer.width) / 2), bottom - this.footer.height)
      .setAlpha(alpha * this.footerAlpha())
  }

  /** Faint while it only says when the counts start over, in full ink when it explains a padlock (critic). */
  private footerAlpha(): number {
    return this.rows.some((row) => row.limit) ? 1 : THEFT_PANEL.quietAlpha
  }
}
