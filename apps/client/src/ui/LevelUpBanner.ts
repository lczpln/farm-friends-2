import { cropOfSeed } from '@ff2/shared'
import type Phaser from 'phaser'
import { BUTTON_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { PAPER_LABEL, LABEL_FONT_KEY, LEVEL_UP, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import { addPaperSlice, addScreenText } from './paperSlice'

type Part = Phaser.GameObjects.NineSlice | Phaser.GameObjects.BitmapText | Phaser.GameObjects.Image

/** The burst's directions (radians, 0 = right, down is positive): a half ring under the banner's middle. */
const SPARK_FROM = -Math.PI / 8
const SPARK_TO = Math.PI + Math.PI / 8

/** One unlocked seed on the banner: its icon with its crop's name under it. */
interface SeedCell {
  icon: Phaser.GameObjects.Image
  name: Phaser.GameObjects.BitmapText
}

/**
 * The biggest moment of the loop: a paper banner right under the top bar, "Nível 5!" and the seeds the new level
 * unlocked (icon and name), sliding down with a few stars thrown out of it, then sliding back up by itself (a banner,
 * not a modal: it never covers the farm's middle). A newer level-up replaces the one shown.
 */
export class LevelUpBanner {
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly unlocked: Phaser.GameObjects.BitmapText
  private readonly seeds: SeedCell[] = []
  private readonly sparks: Phaser.GameObjects.Image[] = []
  private hideTimer?: Phaser.Time.TimerEvent
  private shownSeeds = 0
  /** Each part's resting y, while it slides. */
  private readonly restY = new Map<Part, number>()
  private height = 0

  constructor(private readonly scene: Phaser.Scene) {
    this.panel = addPaperSlice(scene, PAPER_LABEL.height, PAPER_LABEL.height, UI_DEPTH + 11)
    this.title = addScreenText(scene, BUTTON_FONT_KEY).setDepth(UI_DEPTH + 12)
    this.unlocked = addScreenText(scene, LABEL_FONT_KEY, LEVEL_UP.unlocked).setDepth(UI_DEPTH + 12)
    for (let i = 0; i < LEVEL_UP.sparks; i++) {
      this.sparks.push(
        scene.add
          .image(0, 0, ICONS_KEY, iconFrame(scene, 'estrela'))
          .setScrollFactor(0)
          .setDepth(UI_DEPTH + 10)
          .setVisible(false),
      )
    }
    this.setVisible(false)
  }

  /** The level shown now, or null (scripted checks). */
  get shownTitle(): string | null {
    return this.panel.visible ? this.title.text : null
  }

  /** Shows the new level and the seeds it unlocked (none: the title alone). */
  show(level: number, seedIds: readonly string[]): void {
    const { padding, lineGap, top } = LEVEL_UP
    this.title.setText(LEVEL_UP.title(level))
    const row = this.measureSeeds(seedIds)
    const rowWidth = seedIds.length > 0 ? Math.max(this.unlocked.width, row.width) : 0
    const width = padding * 2 + Math.max(this.title.width, rowWidth)
    const unlockHeight = seedIds.length > 0 ? lineGap + this.unlocked.height + lineGap + row.height : 0
    this.height = padding * 2 + this.title.height + unlockHeight
    const middle = Math.round(this.scene.scale.width / 2)
    this.panel.setSize(width, this.height).setPosition(Math.round(middle - width / 2), top)
    this.title.setPosition(Math.round(middle - this.title.width / 2), top + padding)
    const labelTop = top + padding + this.title.height + lineGap
    this.unlocked.setPosition(Math.round(middle - this.unlocked.width / 2), labelTop)
    this.layOutSeeds(row.columns, middle - row.width / 2, labelTop + this.unlocked.height + lineGap)
    this.setVisible(true, seedIds.length > 0)
    this.slideIn()
    this.throwSparks(middle, top + this.height / 2, width / 2, this.height / 2)
    this.hideTimer?.remove()
    this.hideTimer = this.scene.time.delayedCall(LEVEL_UP.holdMs, () => this.slideOut())
  }

  /** Fills a cell per seed and measures the row: each column as wide as its icon or its name. */
  private measureSeeds(seedIds: readonly string[]): { columns: number[]; width: number; height: number } {
    const columns: number[] = []
    let height = 0
    seedIds.forEach((seedId, i) => {
      const cell = (this.seeds[i] ??= this.newSeedCell())
      cell.icon.setFrame(iconFrame(this.scene, seedId))
      cell.name.setText(cropOfSeed(seedId)?.name ?? '')
      columns.push(Math.max(cell.icon.width, cell.name.width))
      height = Math.max(height, cell.icon.height + LEVEL_UP.nameGap + cell.name.height)
    })
    this.shownSeeds = seedIds.length
    const width = columns.reduce((sum, column) => sum + column, 0) + Math.max(0, columns.length - 1) * LEVEL_UP.seedGap
    return { columns, width, height }
  }

  private layOutSeeds(columns: readonly number[], left: number, top: number): void {
    let x = left
    columns.forEach((column, i) => {
      const { icon, name } = this.seeds[i]!
      const centre = x + column / 2
      icon.setPosition(Math.round(centre - icon.width / 2), top)
      name.setPosition(Math.round(centre - name.width / 2), top + icon.height + LEVEL_UP.nameGap)
      x += column + LEVEL_UP.seedGap
    })
  }

  private newSeedCell(): SeedCell {
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 12)
    return { icon, name: addScreenText(this.scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + 12) }
  }

  /** Slides down from above the screen's top into place. */
  private slideIn(): void {
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    const rise = LEVEL_UP.top + this.height
    for (const part of parts) {
      const y = part.y
      this.restY.set(part, y)
      part.setY(y - rise)
      this.scene.tweens.add({ targets: part, y, duration: LEVEL_UP.slideMs, ease: 'Back.easeOut' })
    }
  }

  /** Slides back up out of sight. */
  private slideOut(): void {
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    const rise = LEVEL_UP.top + this.height
    parts.forEach((part, i) => {
      this.scene.tweens.add({
        targets: part,
        y: (this.restY.get(part) ?? part.y) - rise,
        duration: LEVEL_UP.slideMs,
        ease: 'Quad.easeIn',
        onComplete: i === 0 ? () => this.setVisible(false) : undefined,
      })
    })
  }

  /** Stars burst out of the banner's sides and bottom; they slow down and fade only in their last third. */
  private throwSparks(x: number, y: number, halfWidth: number, halfHeight: number): void {
    const { sparkReach, sparkMs } = LEVEL_UP
    const fadeMs = sparkMs / 3
    this.sparks.forEach((spark, i) => {
      // Sideways and down only: up would land them on the top bar (critic r3).
      const angle = SPARK_FROM + (i / (this.sparks.length - 1)) * (SPARK_TO - SPARK_FROM)
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
      this.scene.tweens.killTweensOf(spark)
      spark
        .setPosition(Math.round(x + dx * halfWidth), Math.round(y + dy * halfHeight))
        .setAlpha(1)
        .setVisible(true)
      this.scene.tweens.add({
        targets: spark,
        x: Math.round(x + dx * (halfWidth + sparkReach)),
        y: Math.round(y + dy * (halfHeight + sparkReach)),
        duration: sparkMs,
        ease: 'Quad.easeOut',
      })
      this.scene.tweens.add({
        targets: spark,
        alpha: 0,
        delay: sparkMs - fadeMs,
        duration: fadeMs,
        onComplete: () => spark.setVisible(false),
      })
    })
  }

  private parts(): Part[] {
    const seeds = this.seeds.slice(0, this.shownSeeds).flatMap((cell) => [cell.icon, cell.name])
    return [this.panel, this.title, this.unlocked, ...seeds]
  }

  private setVisible(visible: boolean, withSeeds = visible): void {
    this.panel.setVisible(visible)
    this.title.setVisible(visible)
    this.unlocked.setVisible(visible && withSeeds)
    this.seeds.forEach((cell, i) => {
      const shown = visible && withSeeds && i < this.shownSeeds
      cell.icon.setVisible(shown)
      cell.name.setVisible(shown)
    })
  }
}
