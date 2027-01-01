import type Phaser from 'phaser'
import { WEATHER_LAYER } from '../../constants/hud'
import { JAR_NOTE } from '../../constants/porchJar'
import { UI_DEPTH } from '../../constants/ui'
import type { ScreenPoint } from '../kit/FlyingIcons'
import { TagNote, type TagWords } from '../kit/TagNote'
import { GameWindow } from '../window/GameWindow'

/** What it tells now, and the edges of the disc it hangs from (screen px). */
export type MealWords = () => { words: TagWords; top: ScreenPoint; bottom: ScreenPoint } | undefined

/** The tag that says how full the belly is and when it is empty. It leaves the world as bright as it is; any tap closes it. */
export class MealNote extends GameWindow {
  private readonly note: TagNote
  private isDrawing = false

  constructor(
    scene: Phaser.Scene,
    private readonly words: MealWords,
    private readonly onOpenChange: (isOpen: boolean) => void,
    private readonly onClose: () => void,
  ) {
    super(scene, { colour: 0, alpha: 0, depth: UI_DEPTH + WEATHER_LAYER.dim })
    this.note = new TagNote(scene, () => this.words()?.bottom.y ?? 0, {
      ...JAR_NOTE,
      layer: WEATHER_LAYER.content,
      staysOnTap: true,
      onHide: () => this.gone(),
    })
  }

  open(): void {
    this.opened()
    this.backdrop?.show()
    this.onOpenChange(true)
    this.fitScreen()
  }

  close(): void {
    this.note.hide()
    this.onClose()
  }

  /** Writes it again where the disc is now. */
  fitScreen(): void {
    const now = this.words()
    if (!now) return
    // Writing a tag again takes the last one down first.
    this.isDrawing = true
    this.note.show(now.words, now.top, now.bottom)
    this.isDrawing = false
  }

  /** Closed, or gone by itself after a while. */
  private gone(): void {
    if (this.isDrawing) return
    this.closed()
    this.backdrop?.hide()
    this.onOpenChange(false)
  }
}
