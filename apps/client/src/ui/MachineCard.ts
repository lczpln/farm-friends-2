import { DURATION_ICON } from './duration'
import { MACHINES, countOf, itemName, type MachineId, type PlayerDoc } from '@ff2/shared'
import Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { MENU_SCENE } from '../constants/entryArt'
import { FEEL, LABEL_FONT_KEY, PAPER_INK, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import { CutPaper } from './kit/CutPaper'
import { PlankButton } from './kit/PlankButton'
import { addScreenText } from './paperSlice'
import { GameWindow } from './window/GameWindow'

const DEPTH = UI_DEPTH + 60
const WIDTH = 294
const HEIGHT = 246
const DIM = { colour: 0x241505, alpha: 0.25 } as const

/** The arc previews affordability. A second, explicit tap on this paper pays for the whole craft. */
export class MachineCard extends GameWindow {
  private craft?: { machine: MachineId; doc: PlayerDoc }
  private readonly paper: CutPaper
  private readonly build: PlankButton
  private readonly cancel: PlankButton
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly clock: Phaser.GameObjects.Image
  private readonly hours: Phaser.GameObjects.BitmapText
  private readonly rows
  private affordable = false
  constructor(scene: Phaser.Scene, confirm: (id: MachineId) => void) {
    super(scene, { ...DIM, depth: DEPTH })
    const text = () =>
      addScreenText(scene, LABEL_FONT_KEY)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(PAPER_INK)
        .setDepth(DEPTH + 2)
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
    this.cancel = new PlankButton(scene, { text: 'Voltar' }, { w: 100, h: 44 }, DEPTH + 2, () => this.close())
    this.build = new PlankButton(scene, { text: 'Construir' }, { w: 136, h: 44 }, DEPTH + 2, () => {
      if (!this.craft || !this.affordable) return
      confirm(this.craft.machine)
      this.close()
    })
    this.visible(false)
  }

  show(machine: MachineId, doc: PlayerDoc) {
    this.craft = { machine, doc }
    this.opened()
    this.backdrop?.show()
    this.visible(true)
    this.fitScreen()
  }

  fitScreen(): void {
    if (!this.craft) return
    const { machine, doc } = this.craft
    const recipe = MACHINES[machine]
    const { width, height } = this.scene.scale
    const x = Math.round(width / 2),
      y = Math.round((height - HEIGHT) / 2)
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
        .setText(itemName(item))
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
  }

  close(): void {
    this.closed()
    this.craft = undefined
    this.backdrop?.hide()
    this.visible(false)
  }
  private visible(on: boolean) {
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
