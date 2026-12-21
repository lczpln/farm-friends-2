import { DURATION_ICON } from './duration'
import { MACHINES, countOf, itemInfo, type MachineId, type PlayerDoc } from '@ff2/shared'
import Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { MENU_SCENE } from '../constants/entryArt'
import { FEEL, LABEL_FONT_KEY, PAPER_INK, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import { CutPaper } from './kit/CutPaper'
import { PlankButton } from './kit/PlankButton'
import { addScreenText } from './paperSlice'

const DEPTH = UI_DEPTH + 60
const WIDTH = 294
const HEIGHT = 246

/** The arc previews affordability. A second, explicit tap on this paper pays for the whole craft. */
export class MachineCard {
  private machine?: MachineId
  private readonly shade: Phaser.GameObjects.Rectangle
  private readonly paper: CutPaper
  private readonly build: PlankButton
  private readonly cancel: PlankButton
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly clock: Phaser.GameObjects.Image
  private readonly hours: Phaser.GameObjects.BitmapText
  private readonly rows
  private affordable = false
  constructor(
    private readonly scene: Phaser.Scene,
    confirm: (id: MachineId) => void,
  ) {
    const text = () =>
      addScreenText(scene, LABEL_FONT_KEY)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(PAPER_INK)
        .setDepth(DEPTH + 2)
    this.shade = scene.add
      .rectangle(0, 0, 1, 1, 0x241505, 0.25)
      .setScrollFactor(0)
      .setDepth(DEPTH)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.hide())
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, DEPTH + 1).takeTaps()
    this.title = text().setOrigin(0, 0.5)
    this.hours = text().setOrigin(0, 0.5)
    this.clock = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, DURATION_ICON))
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH + 2)
    this.rows = Array.from({ length: 3 }, () => ({
      icon: scene.add
        .image(0, 0, ICONS_KEY)
        .setScrollFactor(0)
        .setDepth(DEPTH + 2),
      label: text().setOrigin(0, 0.5),
      count: text().setOrigin(1, 0.5),
    }))
    this.cancel = new PlankButton(scene, { text: 'Voltar' }, { w: 100, h: 44 }, DEPTH + 2, () => this.hide())
    this.build = new PlankButton(scene, { text: 'Construir' }, { w: 136, h: 44 }, DEPTH + 2, () => {
      if (!this.machine || !this.affordable) return
      confirm(this.machine)
      this.hide()
    })
    this.hide()
  }
  owns(o: Phaser.GameObjects.GameObject) {
    return o === this.shade || this.paper.parts.some((part) => part === o) || this.build.owns(o) || this.cancel.owns(o)
  }
  get open() {
    return !!this.machine
  }
  show(id: MachineId, doc: PlayerDoc) {
    this.machine = id
    const recipe = MACHINES[id]
    const { width, height } = this.scene.scale
    const x = Math.round(width / 2),
      y = Math.round((height - HEIGHT) / 2)
    this.shade.setPosition(x, height / 2).setDisplaySize(width, height)
    this.paper.place(x - WIDTH / 2, y, WIDTH, HEIGHT)
    this.title.setText(recipe.name)
    this.hours.setText(recipe.hours + ' h')
    const gap = 4
    const scale = Math.min(1, (WIDTH - 24) / (this.title.width + this.clock.width + this.hours.width + gap * 2))
    this.title.setScale(scale)
    this.hours.setScale(scale)
    this.clock.setScale(scale)
    const left = Math.round(x - (this.title.displayWidth + this.clock.displayWidth + this.hours.displayWidth) / 2 - gap)
    this.title.setPosition(left, y + 30)
    this.clock.setPosition(Math.round(left + this.title.displayWidth + gap), y + 30)
    this.hours.setPosition(Math.round(this.clock.x + this.clock.displayWidth + gap), y + 30)
    this.affordable = true
    Object.entries(recipe.materials).forEach(([item, need], i) => {
      const have = countOf(doc.inventory, item),
        row = this.rows[i]!,
        top = y + 72 + i * 40
      if (have < need) this.affordable = false
      row.icon.setFrame(iconFrame(this.scene, item)).setPosition(x - 106, top)
      row.label
        .setText(itemInfo(item)!.name)
        .setScale(1)
        .setPosition(x - 80, top)
      row.count
        .setText(have + '/' + need)
        .setTint(have < need ? 0xa53423 : PAPER_INK)
        .setPosition(x + 119, top)
      row.label.setScale(Math.min(1, (row.count.x - row.count.width - 12 - row.label.x) / row.label.width))
    })
    this.cancel.setCentre(x - 76, y + 203)
    this.build.setCentre(x + 54, y + 203)
    this.build.setAlpha(this.affordable ? 1 : 0.45)
    this.visible(true)
  }
  hide() {
    this.machine = undefined
    this.visible(false)
  }
  private visible(on: boolean) {
    this.shade.setVisible(on)
    this.paper.setVisible(on)
    this.title.setVisible(on)
    this.hours.setVisible(on)
    this.clock.setVisible(on)
    this.cancel.setVisible(on)
    this.build.setVisible(on)
    for (const row of this.rows) {
      row.icon.setVisible(on)
      row.label.setVisible(on)
      row.count.setVisible(on)
    }
  }
}
