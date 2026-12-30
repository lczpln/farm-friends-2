import { dishOf, type EpochMs } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { QUEUE_LIST, QUEUE_TEXT } from '../constants/cookingQueue'
import { NAME_FONT_KEY } from '../constants/entry'
import { BAG_LAYER, LABEL_FONT_KEY, SHEET_STAGE, UI_DEPTH } from '../constants/ui'
import type { BagPoint } from '../ui/BagPanel'
import type { SheetRows, SheetStage } from '../ui/bag/SheetStage'
import { waitWords } from '../ui/duration'
import { addIcon } from '../ui/icons'
import { prefersReducedMotion } from '../ui/kit/feel'
import { ensurePressedSlotTexture } from '../ui/kit/pressedSlot'
import { addPlus, addReadySeal, drawSmallBar } from '../ui/kit/queueMarks'
import type { QueueRow } from './queueRows'

type Part = Phaser.GameObjects.GameObject

const rowY = (index: number) => QUEUE_LIST.firstY + index * QUEUE_LIST.pitch

/** The queue's page: a line for each place, the dish in it and how it is doing, and one for the places still to buy. */
export class QueueList implements SheetStage, SheetRows {
  private readonly box: Phaser.GameObjects.Container
  private picked = -1
  private bar?: { graphics: Phaser.GameObjects.Graphics; startedAt: EpochMs; readyAt: EpochMs }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly audio: GameAudio,
    private readonly rowsNow: () => readonly QueueRow[],
    private readonly now: () => EpochMs,
  ) {
    const { key, side } = QUEUE_LIST.slot
    ensurePressedSlotTexture(scene, key, side)
    this.box = scene.add
      .container()
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
      .setVisible(false)
  }

  readonly rows = this

  /** What is paid or taken here flies to or from the picked line. */
  get target(): BagPoint {
    return this.centreOf(Math.max(0, this.picked))
  }

  place(x: number, y: number, alpha: number): void {
    this.box.setPosition(x - SHEET_STAGE.x, y - SHEET_STAGE.y).setAlpha(alpha)
  }

  enter(): void {
    this.box.setVisible(true)
  }

  leave(): void {
    this.box.setVisible(false)
  }

  at(x: number, y: number): number {
    const { firstY, pitch, middleX, width } = QUEUE_LIST
    return Math.abs(x - middleX) > width / 2 ? -1 : Math.round((y - firstY) / pitch)
  }

  centreOf(index: number): BagPoint {
    return { x: this.box.x + QUEUE_LIST.slot.x, y: this.box.y + rowY(index) }
  }

  draw(picked: number): void {
    this.picked = picked
    this.scene.tweens.killTweensOf(this.box.list)
    this.box.removeAll(true)
    this.bar = undefined
    const { width, pitch, middleX, line, rim } = QUEUE_LIST
    const rows = this.rowsNow()
    rows.forEach((row, i) => {
      const parts = this.partsOf(row)
      const content = this.scene.add.container(0, rowY(i), parts)
      this.box.add(content)
      if (i < rows.length - 1)
        this.box.add(this.scene.add.rectangle(middleX, rowY(i) + line.down, line.width, 1, line.colour))
    })
    if (picked >= 0 && picked < rows.length)
      this.box.add(this.scene.add.rectangle(middleX, rowY(picked), width, pitch).setStrokeStyle(rim.width, rim.colour))
    this.update()
  }

  /** Once a frame while it shows: the dish on the fire fills its bar. */
  update(): void {
    if (!this.bar) return
    const { graphics, startedAt, readyAt } = this.bar
    const { width, height } = QUEUE_LIST.bar
    drawSmallBar(graphics, width, height, (this.now() - startedAt) / (readyAt - startedAt))
  }

  /** The places just bought pop in one after the other, from this line on. */
  popIn(first: number, count: number): void {
    const { everyMs, popMs, popFrom, semitones } = QUEUE_LIST.grow
    const lines = this.box.list.filter((part) => 'list' in part) as Phaser.GameObjects.Container[]
    lines.slice(first, first + count).forEach((line, i) => {
      const land = () => this.audio.play(SOUND.fenceKnock, i * semitones)
      if (prefersReducedMotion()) return land()
      line.setScale(1, popFrom).setAlpha(0)
      const delay = (i + 1) * everyMs
      this.scene.tweens.add({
        targets: line,
        scaleY: 1,
        alpha: 1,
        delay,
        duration: popMs,
        ease: 'Back.easeOut',
        onStart: land,
      })
    })
  }

  private partsOf(row: QueueRow): Part[] {
    const { slot, textX, freeAlpha, lockScale } = QUEUE_LIST
    const place = this.scene.add.image(slot.x, 0, slot.key)
    if (row.kind === 'dish') return [place, ...this.dishParts(row)]
    if (row.kind === 'free') return [place, this.words(textX, 0, QUEUE_TEXT.free).setAlpha(freeAlpha)]
    place.setAlpha(slot.lockedAlpha)
    const mark = row.locked
      ? addIcon(this.scene, slot.x, 0, 'cadeado').setScale(lockScale)
      : addPlus(this.scene, slot.x, 0)
    return [place, mark, this.words(textX, 0, QUEUE_TEXT.more(row.more))]
  }

  private dishParts({ dish, state }: Extract<QueueRow, { kind: 'dish' }>): Part[] {
    const { slot, textX, nameUp, stateDown, bar, ready } = QUEUE_LIST
    const name = this.dishName(textX, -nameUp, dishOf(dish.product)!.name)
    const parts: Part[] = [addIcon(this.scene, slot.x, 0, dish.product), name]
    const small = (x: number, text: string) => this.words(x, stateDown, text.toLocaleUpperCase('pt-BR'), NAME_FONT_KEY)
    if (state === 'waiting') return [...parts, small(textX, QUEUE_TEXT.waiting)]
    if (state === 'ready')
      return [...parts, addReadySeal(this.scene, ready.sealX, stateDown), small(ready.wordX, QUEUE_TEXT.ready)]
    const graphics = this.scene.add.graphics({ x: textX, y: stateDown - bar.height / 2 })
    this.bar = { graphics, startedAt: dish.startedAt, readyAt: dish.readyAt }
    return [...parts, graphics, small(bar.timeX, waitWords(dish.readyAt - this.now()))]
  }

  /** A name too long for its line goes in small capitals. */
  private dishName(x: number, y: number, name: string): Phaser.GameObjects.BitmapText {
    const words = this.words(x, y, name)
    if (words.width <= QUEUE_LIST.width - x) return words
    words.destroy()
    return this.words(x, y, name.toLocaleUpperCase('pt-BR'), NAME_FONT_KEY)
  }

  private words(x: number, y: number, text: string, font: string = LABEL_FONT_KEY): Phaser.GameObjects.BitmapText {
    const words = this.scene.add.bitmapText(x, 0, font, text)
    return words.setY(Math.round(y - words.height / 2))
  }
}
