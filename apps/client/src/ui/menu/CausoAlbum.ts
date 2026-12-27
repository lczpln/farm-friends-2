import Phaser from 'phaser'
import type { CausoId } from '@ff2/shared'
import { CAUSO_ALBUM as ALBUM, CAUSO_PAGES } from '../../constants/causoAlbum'
import { HUD_SCENE } from '../../constants/entryArt'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { addIcon } from '../icons'
import { prefersReducedMotion, pressFeel } from '../kit/feel'
import { centreInkOn } from '../textInk'
import { drawCausoStamp } from './causoStamp'

const DEPTH = UI_DEPTH + MENU_LAYER.content
const INDEX_HEIGHT = 5 * ALBUM.line

/** Only completed memories make a row. The back button returns to the index, even with just one memory. */
export class CausoAlbum {
  private readonly body: Phaser.GameObjects.Container
  private readonly taps: Phaser.GameObjects.Zone[] = []
  // The zone goes away on release. FarmTouch must still know whose tap it was.
  private readonly owned = new WeakSet<Phaser.GameObjects.GameObject>()
  private line = ALBUM.line
  private centreOfRow(i: number) {
    return Math.round(this.line * (i + 0.5))
  }
  private selected?: CausoId

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly width: number,
    private readonly onRead: (id: CausoId) => void,
  ) {
    this.body = scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH)
  }

  get reading(): boolean {
    return this.selected !== undefined
  }

  owns(object: Phaser.GameObjects.GameObject): boolean {
    return this.owned.has(object)
  }

  clear(): void {
    for (const zone of this.taps) zone.destroy()
    this.taps.length = 0
    this.body.removeAll(true)
    this.selected = undefined
  }

  /** Returns the title for the shared menu header. */
  show(memories: readonly CausoId[], id?: CausoId, unread: readonly CausoId[] = []): string {
    this.clear()
    if (id && memories.includes(id)) {
      this.selected = id
      this.read(id, unread.includes(id))
      return CAUSO_PAGES[id].title
    }
    this.line = Math.min(ALBUM.line, Math.floor(INDEX_HEIGHT / Math.max(1, memories.length)))
    memories.forEach((entry, i) => this.row(entry, i, unread.includes(entry)))
    return ALBUM.title
  }

  place(left: number, top: number, alpha: number): void {
    this.body.setPosition(left, top).setAlpha(alpha)
    this.taps.forEach((zone, i) => zone.setPosition(left + this.width / 2, top + this.centreOfRow(i)))
  }

  private row(id: CausoId, index: number, fresh: boolean): void {
    const { scene, width } = this
    const { title, where } = CAUSO_PAGES[id]
    const group = scene.add.container(0, this.centreOfRow(index))
    this.body.add(group)
    if (index) group.add(scene.add.rectangle(0, -Math.ceil(this.line / 2), width, 1, MENU.divider.colour).setOrigin(0))
    const print = scene.add.container(33, 0)
    group.add(print)
    if (this.line < ALBUM.line) print.setScale(this.line / ALBUM.line)
    drawCausoStamp(print, id, index)
    if (fresh) group.add(addIcon(scene, 56, -21, ALBUM.star).setDisplaySize(23, 23))
    const left = 76,
      room = width - left - 36
    const name = scene.add.bitmapText(left, -11, LABEL_FONT_KEY, title).setOrigin(0, 0.5)
    const location = scene.add
      .bitmapText(left, 15, LABEL_FONT_KEY, where)
      .setOrigin(0, 0.5)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(ALBUM.locationInk)
    name.setScale(Math.min(1, room / name.width))
    location.setScale(Math.min(0.82, room / location.width))
    const arrowX = width - 17
    group.add([
      name,
      location,
      scene.add.image(arrowX, 0, HUD_SCENE.closeButton),
      addIcon(scene, arrowX, 0, 'seta-direita').setDisplaySize(27, 27),
    ])

    const zone = scene.add
      .zone(0, 0, width, this.line - 1)
      .setScrollFactor(0)
      .setDepth(DEPTH + 1)
      .setInteractive()
    this.taps.push(zone)
    this.owned.add(zone)
    zone.on('pointerdown', () => pressFeel(scene, [print]))
    zone.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.getDistance() < 10) this.onRead(id)
    })
    if (!prefersReducedMotion()) {
      group.setX(-8).setAlpha(0)
      scene.tweens.add({
        targets: group,
        x: 0,
        alpha: 1,
        duration: ALBUM.rowMs,
        delay: index * ALBUM.rowDelayMs,
        ease: 'Quad.easeOut',
      })
    }
  }

  private read(id: CausoId, fresh: boolean): void {
    const { scene, body } = this
    const centre = this.width / 2
    const { lines, place, where } = CAUSO_PAGES[id]
    const illustration = scene.add.container(centre, 80)
    const text = scene.add.container(centre, 189)
    body.add([illustration, text])
    drawCausoStamp(illustration, id, undefined, fresh)
    lines.forEach((line, i) => {
      if (!line) return
      const label = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, line)
      label.setScale(Math.min(1, (this.width - 4) / label.width))
      centreInkOn(label, 0, i * 27)
      text.add(label)
      if (fresh && !prefersReducedMotion()) {
        scene.tweens.add({
          targets: label.setAlpha(0),
          alpha: 1,
          delay: (id === 'lobo' ? 1400 : 520) + i * 240,
          duration: 230,
        })
        label.once('destroy', () => scene.tweens.killTweensOf(label))
      }
    })
    const rule = scene.add.container(centre, 326)
    body.add(rule)
    for (const side of [-1, 1]) rule.add(scene.add.rectangle(side * 70.5, 0, 113, 1, ALBUM.ruleInk, 0.55))
    rule.add(addIcon(scene, 0, 0, 'coracao').setDisplaySize(18, 18))
    const caption = scene.add
      .bitmapText(0, 0, LABEL_FONT_KEY, where)
      .setScale(0.92)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(ALBUM.captionInk)
    const x = centre + 18
    centreInkOn(caption, x, 352)
    body.add([
      caption,
      addIcon(scene, x - Math.round(caption.displayWidth / 2) - 26, 351, place).setDisplaySize(28, 28),
    ])
    if (!prefersReducedMotion())
      scene.tweens.add({
        targets: text,
        y: { from: text.y + 4, to: text.y },
        alpha: { from: 0, to: 1 },
        duration: ALBUM.textMs,
        ease: 'Quad.easeOut',
      })
  }
}
