import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { LIST_THUMB, MENU, MENU_LAYER } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { RowScroll } from '../kit/RowScroll'
import { addScreenText } from '../paperSlice'
import { listRows, type ListRows } from './listRows'
import type { ProfileLine } from './profileData'

/** A row holds its icon and two lines of words; rows grow a little to fill the paper. */
const MIN_ROW = 50
const DEPTH = UI_DEPTH + MENU_LAYER.content

/** The menu's lists (tools, fishing album): they scroll by whole rows only when the sheet's height can't hold them. */
export class ProfileList {
  private readonly rows: ListRows
  private readonly body: Phaser.GameObjects.Container
  private readonly slots
  private readonly scroll: RowScroll
  private readonly hint
  private data: ProfileLine[] = []
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly width: number,
    /** From the list's top to the paper's foot: how many rows show comes from it. */
    height: number,
  ) {
    this.rows = listRows(height, MIN_ROW)
    const { visible, height: row } = this.rows
    const image = (id: string) => scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, id))
    const text = () => addScreenText(scene, LABEL_FONT_KEY)
    this.body = scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH).setVisible(false)
    this.hint = text().setText('Pesque para preencher\nseu álbum!').setPosition(0, 18)
    const thumb = scene.add.rectangle(width - LIST_THUMB.width, 0, LIST_THUMB.width, 1, LIST_THUMB.colour).setOrigin(0)
    this.body.add([thumb, this.hint])
    this.slots = Array.from({ length: visible }, (_, i) => {
      const icon = image('foice').setPosition(17, row / 2)
      const name = text().setOrigin(0, 0.5),
        detail = text().setOrigin(0, 0.5).setPosition(40, 39).setScale(0.85)
      const stars = Array.from({ length: 3 }, (_, j) =>
        image('estrela')
          .setDisplaySize(16, 16)
          .setPosition(width - 54 + j * 15, 39),
      )
      const rule = scene.add.rectangle(0, row - 1, width - 8, 1, MENU.divider.colour).setOrigin(0)
      const paw = image('pegada-pandora')
        .setPosition(width - 32, 14)
        .setScale(0.7)
        .setTint(0x99532b)
      const line = scene.add.container(0, i * row, [icon, name, detail, ...stars, rule, paw])
      this.body.add(line)
      return { line, icon, name, detail, stars, paw }
    })
    this.scroll = new RowScroll(
      scene,
      this.rows,
      width,
      () => (this.body.visible ? this.body : undefined),
      thumb,
      { top: 0, height: visible * row },
      () => this.draw(),
    )
  }
  setVisible(value: boolean) {
    this.body.setVisible(value)
    this.scroll.release()
  }
  place(left: number, top: number, alpha: number) {
    this.body.setPosition(left, top).setAlpha(alpha)
  }
  show(data: ProfileLine[]) {
    this.data = data
    this.hint.setVisible(data.length === 0)
    this.scroll.show(data.length)
  }
  private draw() {
    const { height: row } = this.rows
    for (const [i, slot] of this.slots.entries()) {
      const entry = this.data[this.scroll.start + i]
      slot.line.setVisible(!!entry)
      if (!entry) continue
      slot.icon.setFrame(iconFrame(this.scene, entry.icon))
      slot.paw.setVisible(!!entry.paw)
      slot.name.setText(entry.name).setPosition(40, entry.detail ? 14 : row / 2)
      slot.name.setScale(Math.min(1, (this.width - 49) / Math.max(1, slot.name.width)))
      slot.detail.setText(entry.detail ?? '').setScale(1)
      slot.detail.setScale(Math.min(0.85, (this.width - 111) / Math.max(1, slot.detail.width)))
      slot.stars.forEach((star, j) => star.setVisible(j < (entry.stars ?? 0)))
    }
  }
}
