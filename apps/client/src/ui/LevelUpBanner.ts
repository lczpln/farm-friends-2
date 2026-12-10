import type Phaser from 'phaser'
import { BUTTON_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { FEEL, HUD_BAR, LABEL_FONT_KEY, LEVEL_UP, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import { addPaperSlice, addScreenText } from './paperSlice'

/**
 * The biggest moment of the loop: a paper ribbon in the upper third, "Nível 5!" and the seeds the new level unlocked,
 * popping in with a few stars thrown out of it, then fading by itself. A newer level-up replaces the one shown.
 */
export class LevelUpBanner {
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly unlocked: Phaser.GameObjects.BitmapText
  private readonly seeds: Phaser.GameObjects.Image[] = []
  private readonly sparks: Phaser.GameObjects.Image[] = []
  private hideTimer?: Phaser.Time.TimerEvent
  private shownSeeds = 0

  constructor(private readonly scene: Phaser.Scene) {
    this.panel = addPaperSlice(scene, HUD_BAR.height, HUD_BAR.height, UI_DEPTH + 11)
    this.title = addScreenText(scene, BUTTON_FONT_KEY).setDepth(UI_DEPTH + 12)
    this.unlocked = addScreenText(scene, LABEL_FONT_KEY, LEVEL_UP.unlocked).setDepth(UI_DEPTH + 12)
    for (let i = 0; i < LEVEL_UP.sparks; i++) {
      this.sparks.push(
        scene.add
          .image(0, 0, ICONS_KEY, iconFrame(scene, 'estrela'))
          .setScrollFactor(0)
          .setDepth(UI_DEPTH + 10),
      )
    }
    this.setVisible(false)
  }

  /** The level shown now, or null (scripted checks). */
  get shownTitle(): string | null {
    return this.panel.visible ? this.title.text : null
  }

  /** Shows the new level and the seed icons it unlocked (none: the title alone). */
  show(level: number, seedIds: readonly string[]): void {
    const { padding, lineGap, iconGap, top } = LEVEL_UP
    const iconSize = HUD_BAR.iconSize
    this.title.setText(LEVEL_UP.title(level))
    const seedsWidth = seedIds.length * iconSize + Math.max(0, seedIds.length - 1) * iconGap
    const rowWidth = seedIds.length > 0 ? Math.max(this.unlocked.width, seedsWidth) : 0
    const width = padding * 2 + Math.max(this.title.width, rowWidth)
    const unlockHeight = seedIds.length > 0 ? lineGap + this.unlocked.height + lineGap + iconSize : 0
    const height = padding * 2 + this.title.height + unlockHeight
    const middle = Math.round(this.scene.scale.width / 2)
    const left = Math.round(middle - width / 2)
    this.panel.setSize(width, height).setPosition(left, top)
    this.title.setPosition(Math.round(middle - this.title.width / 2), top + padding)
    const labelTop = top + padding + this.title.height + lineGap
    this.unlocked.setPosition(Math.round(middle - this.unlocked.width / 2), labelTop)
    this.layOutSeeds(seedIds, middle - seedsWidth / 2, labelTop + this.unlocked.height + lineGap)
    this.setVisible(true, seedIds.length > 0)
    this.popIn()
    this.throwSparks(middle, top + height / 2, width / 2, height / 2)
    this.hideTimer?.remove()
    this.hideTimer = this.scene.time.delayedCall(LEVEL_UP.holdMs, () => this.fadeOut())
  }

  private layOutSeeds(seedIds: readonly string[], left: number, top: number): void {
    const iconSize = HUD_BAR.iconSize
    seedIds.forEach((seedId, i) => {
      const icon = (this.seeds[i] ??= this.scene.add
        .image(0, 0, ICONS_KEY)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + 12))
      icon
        .setFrame(iconFrame(this.scene, seedId))
        .setPosition(Math.round(left + i * (iconSize + LEVEL_UP.iconGap)), top)
    })
    for (let i = seedIds.length; i < this.seeds.length; i++) this.seeds[i]!.setVisible(false)
    this.shownSeeds = seedIds.length
  }

  /** Rises a little while fading in, like the other paper panels. */
  private popIn(): void {
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) {
      const y = part.y
      part.setAlpha(0).setY(y + FEEL.popOffset)
      this.scene.tweens.add({ targets: part, alpha: 1, y, duration: FEEL.popMs * 2, ease: 'Back.easeOut' })
    }
  }

  /** Stars burst out of the ribbon's edge in a ring, then fade as they slow down. */
  private throwSparks(x: number, y: number, halfWidth: number, halfHeight: number): void {
    const { sparkReach, sparkMs } = LEVEL_UP
    this.sparks.forEach((spark, i) => {
      const angle = (i / this.sparks.length) * Math.PI * 2 - Math.PI / 2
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
        delay: sparkMs / 2,
        duration: sparkMs / 2,
        onComplete: () => spark.setVisible(false),
      })
    })
  }

  private fadeOut(): void {
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    this.scene.tweens.add({
      targets: parts,
      alpha: 0,
      duration: FEEL.toastFadeMs,
      onComplete: () => this.setVisible(false),
    })
  }

  private parts(): (Phaser.GameObjects.NineSlice | Phaser.GameObjects.BitmapText | Phaser.GameObjects.Image)[] {
    return [this.panel, this.title, this.unlocked, ...this.seeds.slice(0, this.shownSeeds)]
  }

  private setVisible(visible: boolean, withSeeds = visible): void {
    this.panel.setVisible(visible)
    this.title.setVisible(visible)
    this.unlocked.setVisible(visible && withSeeds)
    this.seeds.forEach((icon, i) => icon.setVisible(visible && withSeeds && i < this.shownSeeds))
  }
}
