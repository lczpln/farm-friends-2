import { DOG_NAME_MAX_LENGTH, FARM_COMMAND, validateDogName } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { FRIENDS_SCENE, MENU_SCENE } from '../constants/entryArt'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { addIcon } from '../ui/icons'
import { CutPaper } from '../ui/kit/CutPaper'
import { PlankButton } from '../ui/kit/PlankButton'
import { WoodButton } from '../ui/kit/WoodButton'
import { addScreenText } from '../ui/paperSlice'
import { TextField } from '../ui/TextField'
import { GameWindow } from '../ui/window/GameWindow'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'

const DEPTH = UI_DEPTH + 60
const WIDTH = 328
const HEIGHT = 248
const DIM = { colour: 0x241505, alpha: 0.48 } as const

/** The same name slot and pencil as the friends panel. Only mounted while the sheet owns the keyboard. */
export class DogNameSheet extends GameWindow {
  private field?: TextField
  private readonly frame
  private readonly paper
  private readonly portrait
  private readonly title
  private readonly count
  private readonly save
  private readonly closeButton

  constructor(
    scene: Phaser.Scene,
    private readonly session: FarmSession,
    private readonly ui: FarmUi,
  ) {
    super(scene, { ...DIM, depth: DEPTH })
    this.frame = new CutPaper(scene, MENU_SCENE.frame, FEEL.toastCorner, DEPTH + 1).takeTaps()
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, DEPTH + 2).takeTaps()
    this.portrait = addIcon(scene, 0, 0, 'cachorro-latido')
      .setScrollFactor(0)
      .setDepth(DEPTH + 3)
      .setScale(2)
    this.title = addScreenText(scene, LABEL_FONT_KEY, 'Nome do cachorro')
      .setOrigin(0.5)
      .setDepth(DEPTH + 3)
    this.count = addScreenText(scene, LABEL_FONT_KEY)
      .setOrigin(1, 0.5)
      .setDepth(DEPTH + 3)
    this.closeButton = new WoodButton(scene, 'fechar', DEPTH + 4, () => this.close())
    this.save = new PlankButton(scene, { text: 'Salvar nome' }, { w: 184, h: 40 }, DEPTH + 3, () => this.submit())
    this.visible(false)
  }

  show() {
    if (this.isOpen || !this.session.canWork) return
    this.field = new TextField(this.scene, 0, 0, 'Nome do cachorro', DOG_NAME_MAX_LENGTH, () => this.submit(), {
      slotKey: FRIENDS_SCENE.field,
      fixed: true,
    })
      .setDepth(DEPTH + 3)
      .addIcon('lapis')
    this.field.value = this.session.store.doc.dogName ?? ''
    this.field.onInput(() => this.check())
    this.check()
    this.opened()
    this.fitScreen()
    this.backdrop?.show()
    this.visible(true)
    this.ui.audio.play(SOUND.open)
  }
  private check() {
    const value = this.field!.value
    const checked = validateDogName(value)
    this.count.setText(
      !checked.ok && checked.problem === 'caracteres' ? 'Nome inválido' : value.length + '/' + DOG_NAME_MAX_LENGTH,
    )
    this.save.setAlpha(checked.ok ? 1 : 0.45)
    return checked
  }
  private submit() {
    if (!this.field) return
    const checked = this.check()
    if (!checked.ok || this.session.run({ type: FARM_COMMAND.nameDog, name: checked.name }).refusal) {
      this.field.shake()
      this.ui.audio.play(SOUND.denied)
      return
    }
    this.hide(SOUND.confirm)
  }
  close(): void {
    this.hide(SOUND.close)
  }
  private hide(sound: string) {
    this.closed()
    this.backdrop?.hide()
    this.field?.destroy()
    this.field = undefined
    this.visible(false)
    this.ui.audio.play(sound)
  }
  private visible(on: boolean) {
    for (const part of [this.frame, this.paper, this.portrait, this.title, this.count, this.closeButton, this.save])
      part.setVisible(on)
  }
  fitScreen(): void {
    if (!this.field) return
    const { width, height } = this.scene.scale
    const x = Math.round(width / 2),
      y = Math.round((height - HEIGHT) / 2)
    this.frame.place(x - WIDTH / 2, y, WIDTH, HEIGHT)
    this.paper.place(x - WIDTH / 2 + 6, y + 6, WIDTH - 12, HEIGHT - 12)
    this.portrait.setPosition(x, y + 45)
    this.title.setPosition(x, y + 90)
    this.field.moveTo(x, y + 130)
    this.count.setPosition(x + 143, y + 165)
    this.save.setCentre(x, y + 209)
    this.closeButton.setCentre(Math.min(width - this.closeButton.size / 2, x + WIDTH / 2 - 6), y + 6)
  }
}
