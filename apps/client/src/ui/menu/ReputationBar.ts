import Phaser from 'phaser'
import { REPUTATION_MAX, REPUTATION_MIN, reputationTitle } from '@ff2/shared'
import { ICONS_KEY, NAME_FONT_KEY } from '../../constants/entry'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { GOOD_ICON, REPUTATION_BAR, REPUTATION_INFO, REPUTATION_PAGE, REPUTATION_TEXT } from '../../constants/reputation'
import { THEFT_ICON } from '../../constants/theft'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { prefersReducedMotion, pressFeel } from '../kit/feel'
import { ensurePixelTexture } from '../kit/pixelTexture'
import { fillSegment } from '../kit/segments'
import { addScreenText } from '../paperSlice'
import { signed, trackSpan } from './reputationTrack'

/** The Profile's read-only reputation bar (#646): thief at one end, heart at the other, the score riding the track. */
export class ReputationBar {
  private readonly label: Phaser.GameObjects.BitmapText
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly number: Phaser.GameObjects.BitmapText
  private readonly scale: readonly Phaser.GameObjects.BitmapText[]
  private readonly thief: Phaser.GameObjects.Image
  private readonly heart: Phaser.GameObjects.Image
  private readonly track: Phaser.GameObjects.Graphics
  private readonly marker: Phaser.GameObjects.Graphics
  /** The Profile's bar opens the details page: the whole section takes the tap, a wood "i" says so. */
  private touch: Phaser.GameObjects.Zone | undefined
  private info: Phaser.GameObjects.Image | undefined
  /** What the bar draws now: it slides to a new score. */
  private readonly shown = { score: 0 }
  private known = false
  private box = { left: 0, top: 0, width: 0, alpha: 1 }

  constructor(
    private readonly scene: Phaser.Scene,
    /** On the details page the title rides over the number, and the word and the scale of the Profile stay away. */
    private readonly riding = false,
  ) {
    const depth = UI_DEPTH + MENU_LAYER.content
    this.label = addScreenText(scene, LABEL_FONT_KEY, REPUTATION_TEXT.label).setDepth(depth)
    this.title = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    this.scale = [REPUTATION_MIN, 0, REPUTATION_MAX].map((at) =>
      addScreenText(scene, NAME_FONT_KEY, String(at)).setDepth(depth),
    )
    const icon = (id: string) =>
      scene.add
        .image(0, 0, ICONS_KEY, iconFrame(scene, id))
        .setDisplaySize(REPUTATION_BAR.iconSize, REPUTATION_BAR.iconSize)
        .setScrollFactor(0)
        .setDepth(depth)
    this.thief = icon(THEFT_ICON)
    this.heart = icon(GOOD_ICON)
    this.track = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.fill)
    this.marker = scene.add.graphics().setScrollFactor(0).setDepth(depth)
    this.number = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.tweens.killTweensOf(this.shown))
  }

  show(score: number): void {
    this.scene.tweens.killTweensOf(this.shown)
    this.title.setText(REPUTATION_TEXT.title[reputationTitle(score)])
    if (!this.known || prefersReducedMotion()) this.shown.score = score
    this.known = true
    if (this.shown.score === score) return this.draw()
    this.scene.tweens.add({
      targets: this.shown,
      score,
      duration: REPUTATION_BAR.slideMs,
      ease: 'Quad.easeInOut',
      onUpdate: () => this.draw(),
    })
  }

  setVisible(visible: boolean): void {
    for (const part of this.parts()) part.setVisible(visible)
    this.touch?.setVisible(visible)
    this.info?.setVisible(visible)
    if (!this.riding) return
    for (const part of [this.label, ...this.scale]) part.setVisible(false)
  }

  /** The middle of the track, from the bar's top. */
  get trackY(): number {
    return this.riding ? REPUTATION_PAGE.bar.trackY : REPUTATION_BAR.trackY
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.touch
  }

  /** The whole section takes a tap. */
  onTap(open: () => void): this {
    const depth = UI_DEPTH + MENU_LAYER.content
    ensurePixelTexture(this.scene, REPUTATION_INFO)
    const info = this.scene.add.image(0, 0, REPUTATION_INFO.key).setScrollFactor(0).setDepth(depth)
    this.info = info
    this.touch = this.scene.add
      .zone(0, 0, 1, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(this.scene, [info]))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, open)
    return this
  }

  layout(left: number, top: number, width: number, alpha: number): void {
    this.box = { left, top, width, alpha }
    const { iconRoom, iconSize, scaleY, scaleAlpha } = REPUTATION_BAR
    const { trackY } = this
    this.label.setPosition(left, top)
    this.title.setPosition(left + width - this.title.width, top)
    this.thief.setPosition(left + iconSize / 2, top + trackY)
    this.heart.setPosition(left + width - iconSize / 2, top + trackY)
    const from = left + iconRoom
    const span = width - 2 * iconRoom
    this.scale.forEach((text, i) => {
      const x = from + (span * i) / 2 - (text.width * i) / 2
      text.setPosition(Math.round(x), top + scaleY)
    })
    for (const part of this.parts()) part.setAlpha(alpha)
    for (const text of this.scale) text.setAlpha(alpha * scaleAlpha)
    this.info?.setPosition(left + width - iconSize / 2, top + REPUTATION_BAR.infoY).setAlpha(alpha)
    this.touch?.setPosition(left, top).setSize(width, REPUTATION_BAR.height)
    this.draw()
  }

  private parts() {
    return [this.label, this.title, this.number, ...this.scale, this.thief, this.heart, this.track, this.marker]
  }

  private draw(): void {
    const { iconRoom, trackHeight, zeroWidth, marker, colours } = REPUTATION_BAR
    const score = Math.round(this.shown.score)
    const left = this.box.left + iconRoom
    const width = this.box.width - 2 * iconRoom
    const middle = this.box.top + this.trackY
    const top = middle - trackHeight / 2
    this.number.setText(signed(score))
    const tab = this.number.width + 2 * marker.padding
    const span = trackSpan(score, left, width, tab)

    this.track.clear()
    this.track.fillStyle(colours.rim).fillRect(left - 2, top - 2, width + 4, trackHeight + 4)
    fillSegment(this.track, left, top, width, trackHeight, MENU.xpEmptyTones)
    if (span.fillTo > span.fillFrom) {
      const tones = score < 0 ? colours.bad : colours.good
      fillSegment(this.track, span.fillFrom, top, span.fillTo - span.fillFrom, trackHeight, tones)
    }
    const zero = left + Math.round(width / 2)
    this.track.fillStyle(colours.rim).fillRect(zero - zeroWidth / 2, top - 4, zeroWidth, trackHeight + 8)

    if (this.riding) this.rideTitle(span.marker)
    else this.drawPlus()

    const x = span.marker - Math.round(tab / 2)
    const y = middle - marker.height / 2
    this.marker.clear()
    this.marker.fillStyle(colours.rim).fillRoundedRect(x - 2, y - 2, tab + 4, marker.height + 4, marker.radius)
    this.marker.fillStyle(colours.marker).fillRoundedRect(x, y, tab, marker.height, marker.radius - 2)
    this.number.setPosition(x + marker.padding, Math.round(middle - this.number.height / 2))
  }

  /** The title stands over the number, held inside the bar's ends. */
  private rideTitle(marker: number): void {
    const { left, top, width } = this.box
    const most = left + width - this.title.width
    this.title.setPosition(Math.round(Math.max(left, Math.min(most, marker - this.title.width / 2))), top + REPUTATION_PAGE.bar.titleY)
  }

  /** The small face has no "+". */
  private drawPlus(): void {
    const { arm, thick, gap, ink } = REPUTATION_BAR.plus
    const most = this.scale[2]!
    const plusX = most.x - gap - arm
    const plusY = Math.round(most.y + most.height / 2 - thick / 2)
    this.track.fillStyle(ink, REPUTATION_BAR.scaleAlpha)
    this.track.fillRect(plusX, plusY, arm, thick)
    this.track.fillRect(plusX + (arm - thick) / 2, plusY - (arm - thick) / 2, thick, (arm - thick) / 2)
    this.track.fillRect(plusX + (arm - thick) / 2, plusY + thick, thick, (arm - thick) / 2)
  }
}
