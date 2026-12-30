import { DURATION_ICON, isDurationCaption } from '../ui/duration'
import Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { NOTICE_SCENE } from '../constants/entryArt'
import { BUBBLE_CAPTION, BUBBLE_RADIUS } from '../constants/interaction'
import { COIN_ICON, FEEL, LABEL_FONT_KEY, QUALITY_STAR_ICON } from '../constants/ui'
import { iconFrame } from '../ui/icons'
import { CutPaper } from '../ui/kit/CutPaper'
import type { BubbleCaption } from './Interactable'

/**
 * The line under an action bubble (#139): a price with its coin, a timer with its clock, or text such as the Nível still missing, on a
 * parchment tag (the unlock tags' paper). A `lead` line above it says what the price is for (#409). It lives in a container centred on its bubble, so it springs, shrinks and
 * shakes with it.
 */
export class BubbleCaptionTag {
  readonly container: Phaser.GameObjects.Container
  private readonly tag: CutPaper
  private readonly symbol: Phaser.GameObjects.Image
  private readonly stars: Phaser.GameObjects.Image[] = []
  private readonly label: Phaser.GameObjects.BitmapText
  private readonly lead: Phaser.GameObjects.BitmapText

  constructor(scene: Phaser.Scene) {
    this.tag = new CutPaper(scene, NOTICE_SCENE.strip, FEEL.toastCorner, 0)
    // The kit's paper is a screen piece; here it rides a world bubble.
    for (const part of this.tag.parts) part.setScrollFactor(1)
    this.symbol = scene.add.image(0, 0, ICONS_KEY).setOrigin(0, 0.5)
    this.label = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0, 0)
    this.lead = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0, 0)
    this.container = scene.add
      .container(0, 0, [...this.tag.parts, this.symbol, this.label, this.lead])
      .setDepth(DEPTH.actionArc)
      .setVisible(false)
  }

  /** Shows the line under a bubble centred at (x, y), in world px. */
  show(caption: BubbleCaption, x: number, y: number): void {
    this.layOut(caption)
    this.container.setPosition(x, y).setScale(1).setAlpha(1).setVisible(true)
  }

  /** Lays the line out about its bubble's middle, and says how wide its tag is and how far it rises over that middle. */
  layOut(caption: BubbleCaption): { width: number; rise: number } {
    const { gap, padX, padY, coinGap, leadGap, durationScale, lockIcon, lockScale, warnColour } = BUBBLE_CAPTION
    const scene = this.container.scene
    const icon = caption.lock
      ? lockIcon
      : caption.coin
        ? COIN_ICON
        : isDurationCaption(caption.text)
          ? DURATION_ICON
          : undefined
    const iconScale = icon === DURATION_ICON ? durationScale : icon === lockIcon ? lockScale : 1
    this.symbol.setVisible(!!icon)
    if (icon) this.symbol.setFrame(iconFrame(scene, icon)).setScale(iconScale)
    this.label.setText(caption.text)
    if (caption.warn) this.label.setTintMode(Phaser.TintModes.FILL).setTint(warnColour)
    else this.label.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
    this.lead.setText(caption.lead ?? '').setVisible(!!caption.lead)
    const leadHeight = caption.lead ? this.lead.height + leadGap : 0
    const symbolWidth = icon ? this.symbol.displayWidth + coinGap : 0
    const lineHeight = Math.max(this.label.height, icon ? this.symbol.displayHeight : 0, caption.stars ? 12 : 0)
    const stars = caption.stars ?? 0
    while (this.stars.length < stars) {
      const star = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, QUALITY_STAR_ICON)).setScale(0.55)
      this.stars.push(star)
      this.container.add(star)
    }
    const rowWidth = symbolWidth + this.label.width
    const width = Math.max(rowWidth + stars * 10, caption.lead ? this.lead.width : 0) + padX * 2
    const height = leadHeight + lineHeight + padY * 2
    const shift = caption.shift ?? 0
    const left = shift - Math.round(width / 2)
    const top = caption.above ? -BUBBLE_RADIUS - gap - height : BUBBLE_RADIUS + gap
    this.tag.place(left, top, width, height)
    const middle = top + padY + leadHeight + Math.round(lineHeight / 2)
    this.stars.forEach((star, index) =>
      star.setVisible(index < stars).setPosition(shift + (index - (stars - 1) / 2) * 10, middle),
    )
    const rowLeft = caption.lead ? shift - Math.round(rowWidth / 2) : left + padX
    this.lead.setPosition(shift - Math.round(this.lead.width / 2), top + padY)
    this.symbol.setPosition(rowLeft, middle)
    this.label.setPosition(rowLeft + symbolWidth, middle - Math.round(this.label.height / 2))
    return { width, rise: Math.max(0, -top) }
  }

  hide(): void {
    this.container.setVisible(false)
  }
}
