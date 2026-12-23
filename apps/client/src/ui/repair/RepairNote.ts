import Phaser from 'phaser'
import { BUBBLE_PAPER_COLOURS } from '../../constants/interaction'
import { REPAIR_NOTE } from '../../constants/repairs'
import { LABEL_FONT_KEY, PAPER_PANEL_CORNER, PAPER_PANEL_KEY, UI_DEPTH } from '../../constants/ui'
import type { RepairCard } from '../../farm/repairCard'
import { addIcon } from '../icons'
import type { ScreenPoint } from '../kit/FlyingIcons'

/**
 * The small tag over a tapped repair piece (#644, Lucas's option 2 "Carpintaria"): the game's paper with a dark rim and
 * a tail pointing down at the piece, the piece's name, and under it one short line (the padlock first while the Nível
 * is short). Sized to its words, up to two lines, and kept whole on the screen. It only informs: orders are taken at
 * the carpentry (#273). It fades in and goes on the next tap or after a while.
 */
export class RepairNote {
  private box: Phaser.GameObjects.Container | undefined
  private timer: Phaser.Time.TimerEvent | undefined
  private fade: Phaser.Tweens.Tween | undefined
  private shownCard: RepairCard | null = null

  constructor(
    private readonly scene: Phaser.Scene,
    /** The HUD's lower edge (screen px): the tag never covers the HUD, it opens under the piece instead. */
    private readonly hudBottom: () => number,
  ) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.hide())
  }

  /** The card shown now (scripted checks), or null. */
  get shown(): RepairCard | null {
    return this.shownCard
  }

  /** The tag's box on the screen while shown (scripted checks), or null. */
  get bounds(): Phaser.Geom.Rectangle | null {
    return this.box?.getBounds() ?? null
  }

  /**
   * Shows the tag with its tail's tip over `pieceTop` (screen px), or, when there is no room under the HUD, under
   * `pieceBottom` with the tail pointing up; kept on the screen. The next tap takes it away.
   */
  show(card: RepairCard, pieceTop: ScreenPoint, pieceBottom: ScreenPoint): void {
    this.hide()
    this.shownCard = card
    const { padX, padY, lineGap, rimPx, tailHalf, tailHeight, abovePiece, screenMargin, maxWidth } = REPAIR_NOTE
    const scene = this.scene
    const screenW = scene.scale.width
    const room = Math.min(maxWidth, screenW - screenMargin * 2) - padX * 2
    const ink = (text: Phaser.GameObjects.BitmapText) =>
      text.setTintMode(Phaser.TintModes.FILL).setTint(BUBBLE_PAPER_COLOURS.outline)
    const title = ink(scene.add.bitmapText(0, 0, LABEL_FONT_KEY, card.name))
    const lock = card.locked ? addIcon(scene, 0, 0, REPAIR_NOTE.lockIcon) : undefined
    lock?.setDisplaySize(REPAIR_NOTE.lockSize, REPAIR_NOTE.lockSize)
    const lockW = lock ? REPAIR_NOTE.lockSize + REPAIR_NOTE.lockGap : 0
    const line = card.line
      ? ink(scene.add.bitmapText(0, 0, LABEL_FONT_KEY, card.line).setMaxWidth(room - lockW))
      : undefined
    const lineW = line ? lockW + line.width : 0
    const c = PAPER_PANEL_CORNER
    const width = Math.max(c * 2, Math.ceil(Math.max(title.width, lineW)) + padX * 2)
    const lineH = line ? Math.max(line.height, lock ? REPAIR_NOTE.lockSize : 0) : 0
    const height = Math.max(c * 2, title.height + (line ? lineGap + lineH : 0) + padY * 2)

    // The paper's top left on the screen, clamped inside it; the tail slides along the foot to stay over the piece.
    const left = Math.round(Phaser.Math.Clamp(pieceTop.x - width / 2, screenMargin, screenW - width - screenMargin))
    const above = Math.round(pieceTop.y - abovePiece) - tailHeight - height
    const under = above < this.hudBottom() + screenMargin
    const top = under ? Math.round(pieceBottom.y + abovePiece + tailHeight) : above
    const tailX = Math.round(Phaser.Math.Clamp(pieceTop.x - left, c + tailHalf, width - c - tailHalf))

    const rim = scene.add.graphics()
    rim
      .fillStyle(BUBBLE_PAPER_COLOURS.outline)
      .fillRoundedRect(-rimPx, -rimPx, width + rimPx * 2, height + rimPx * 2, c + rimPx)
    const tail = scene.add.graphics()
    // The tail leaves the paper's foot pointing down, or its head pointing up when the tag opens under the piece.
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
      line.setPosition(rowLeft + lockW, rowTop + Math.round((lineH - line.height) / 2))
      parts.push(line)
      if (lock) parts.push(lock.setPosition(rowLeft + REPAIR_NOTE.lockSize / 2, rowTop + Math.round(lineH / 2)))
    }
    this.box = scene.add
      .container(left, top, parts)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 1)
      .setAlpha(0)
    this.fade = scene.tweens.add({ targets: this.box, alpha: 1, duration: REPAIR_NOTE.fadeMs })
    this.timer = scene.time.delayedCall(REPAIR_NOTE.holdMs, () => this.hide())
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
    this.shownCard = null
  }
}
