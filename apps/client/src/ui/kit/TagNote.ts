import Phaser from 'phaser'
import { BUBBLE_PAPER_COLOURS } from '../../constants/interaction'
import { LABEL_FONT_KEY, PAPER_PANEL_CORNER, PAPER_PANEL_KEY, TAG_NOTE, UI_DEPTH } from '../../constants/ui'
import { addIcon } from '../icons'
import type { ScreenPoint } from './FlyingIcons'

/** What a tag says: a name, and one short line under it, opening with the padlock while it is out of reach. */
export interface TagWords {
  name: string
  line: string | null
  locked: boolean
  lineIcon?: string
}

export interface TagNoteOptions {
  /** Draw order over UI_DEPTH. */
  layer?: number
  holdMs?: number
  /** It stays for `holdMs` whatever is tapped: nobody asked for it with a tap of their own. */
  staysOnTap?: boolean
  /** Kept this far inside the screen's edge: further for a wide paper, which would look pushed against it. */
  screenMargin?: number
  onHide?(): void
}

/**
 * The small tag over a tapped thing (#644, Lucas's option 2 "Carpintaria"): the game's paper with a dark rim and a tail
 * pointing at it, its name, and under it one short line. Sized to its words, up to two lines, and kept whole on the
 * screen. It only informs. It fades in and goes on the next tap or after a while.
 */
export class TagNote {
  private box: Phaser.GameObjects.Container | undefined
  private timer: Phaser.Time.TimerEvent | undefined
  private fade: Phaser.Tweens.Tween | undefined
  private words: TagWords | null = null

  constructor(
    private readonly scene: Phaser.Scene,
    /** The HUD's lower edge (screen px): the tag never covers the HUD, it opens under the thing instead. */
    private readonly hudBottom: () => number,
    private readonly options: TagNoteOptions = {},
  ) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.hide())
  }

  /** What it says now (scripted checks), or null. */
  get shown(): TagWords | null {
    return this.words
  }

  /** The tag's box on the screen while shown (scripted checks), or null. */
  get bounds(): Phaser.Geom.Rectangle | null {
    return this.box?.getBounds() ?? null
  }

  /**
   * Shows the tag with its tail's tip over `thingTop` (screen px), or, when there is no room under the HUD, under
   * `thingBottom` with the tail pointing up; kept on the screen.
   */
  show(words: TagWords, thingTop: ScreenPoint, thingBottom: ScreenPoint): void {
    this.hide()
    this.words = words
    const { padX, padY, lineGap, rimPx, tailHalf, tailHeight, offThing, maxWidth } = TAG_NOTE
    const screenMargin = this.options.screenMargin ?? TAG_NOTE.screenMargin
    const scene = this.scene
    const screenW = scene.scale.width
    const room = Math.min(maxWidth, screenW - screenMargin * 2) - padX * 2
    const ink = (text: Phaser.GameObjects.BitmapText) =>
      text.setTintMode(Phaser.TintModes.FILL).setTint(BUBBLE_PAPER_COLOURS.outline)
    const title = ink(scene.add.bitmapText(0, 0, LABEL_FONT_KEY, words.name).setCenterAlign())
    const icon = words.locked ? TAG_NOTE.lockIcon : words.lineIcon
    const mark = icon ? addIcon(scene, 0, 0, icon) : undefined
    mark?.setDisplaySize(TAG_NOTE.lockSize, TAG_NOTE.lockSize)
    const markGap = words.locked ? TAG_NOTE.lockGap : TAG_NOTE.lineIconGap
    const markW = mark ? TAG_NOTE.lockSize + markGap : 0
    const line = words.line
      ? ink(scene.add.bitmapText(0, 0, LABEL_FONT_KEY, words.line).setMaxWidth(room - markW))
      : undefined
    const lineW = line ? markW + line.width : 0
    const c = PAPER_PANEL_CORNER
    const width = Math.max(c * 2, Math.ceil(Math.max(title.width, lineW)) + padX * 2)
    const lineH = line ? Math.max(line.height, mark ? TAG_NOTE.lockSize : 0) : 0
    const height = Math.max(c * 2, title.height + (line ? lineGap + lineH : 0) + padY * 2)

    // The paper's top left on the screen, clamped inside it; the tail slides along the foot to stay over the thing.
    const left = Math.round(Phaser.Math.Clamp(thingTop.x - width / 2, screenMargin, screenW - width - screenMargin))
    const above = Math.round(thingTop.y - offThing) - tailHeight - height
    const under = above < this.hudBottom() + screenMargin
    const top = under ? Math.round(thingBottom.y + offThing + tailHeight) : above
    const tailX = Math.round(Phaser.Math.Clamp(thingTop.x - left, c + tailHalf, width - c - tailHalf))

    const rim = scene.add.graphics()
    rim
      .fillStyle(BUBBLE_PAPER_COLOURS.outline)
      .fillRoundedRect(-rimPx, -rimPx, width + rimPx * 2, height + rimPx * 2, c + rimPx)
    const tail = scene.add.graphics()
    // The tail leaves the paper's foot pointing down, or its head pointing up when the tag opens under the thing.
    const side = under ? -1 : 1
    const base = under ? 0 : height
    tail
      .fillStyle(BUBBLE_PAPER_COLOURS.outline)
      .fillTriangle(
        tailX - tailHalf - rimPx,
        base,
        tailX + tailHalf + rimPx,
        base,
        tailX,
        base + side * (tailHeight + rimPx),
      )
      .fillStyle(BUBBLE_PAPER_COLOURS.paper)
      .fillTriangle(tailX - tailHalf, base, tailX + tailHalf, base, tailX, base + side * (tailHeight - rimPx))
    const paper = scene.add.nineslice(0, 0, PAPER_PANEL_KEY, undefined, width, height, c, c, c, c).setOrigin(0, 0)
    title.setPosition(Math.round((width - title.width) / 2), padY)
    const parts: Phaser.GameObjects.GameObject[] = [rim, tail, paper, title]
    if (line) {
      const rowTop = padY + title.height + lineGap
      const rowLeft = Math.round((width - lineW) / 2)
      line.setPosition(rowLeft + markW, rowTop + Math.round((lineH - line.height) / 2))
      parts.push(line)
      if (mark) parts.push(mark.setPosition(rowLeft + TAG_NOTE.lockSize / 2, rowTop + Math.round(lineH / 2)))
    }
    this.box = scene.add
      .container(left, top, parts)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + (this.options.layer ?? TAG_NOTE.layer))
      .setAlpha(0)
    this.fade = scene.tweens.add({ targets: this.box, alpha: 1, duration: TAG_NOTE.fadeMs })
    this.timer = scene.time.delayedCall(this.options.holdMs ?? TAG_NOTE.holdMs, () => this.hide())
    if (this.options.staysOnTap) return
    // Taken away by the next tap anywhere (this one is still going up).
    scene.time.delayedCall(0, () => scene.input.once(Phaser.Input.Events.POINTER_DOWN, () => this.hide()))
  }

  hide(): void {
    this.timer?.remove()
    this.timer = undefined
    this.fade?.stop()
    this.fade = undefined
    this.box?.destroy()
    this.box = undefined
    if (this.words) this.options.onHide?.()
    this.words = null
  }
}
