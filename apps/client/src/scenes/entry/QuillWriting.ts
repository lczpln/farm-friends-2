import type Phaser from 'phaser'
import {
  DEED_NAME_FONT_INFO_KEY,
  DEED_NAME_FONT_KEY,
  DEED_SIGNING,
  SIGNATURE_FONT_INFO_KEY,
  SIGNATURE_FONT_KEY,
} from '../../constants/entry'
import { fontMetrics } from '../../ui/atelierFont'
import { addIcon } from '../../ui/icons'
import { textCanvas } from '../../ui/kit/domPictures'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { penPath, writingMs } from './penPath'

const CHANNELS = 4
const ALPHA = 3

/**
 * A quill that writes a name in the school hand: the ink shows column by column and the quill's point follows the
 * ink's own line, so it dips and climbs with the letters. Everything is placed inside `sheet`, centred on `centreX`
 * with the letters standing on `baselineY`.
 */
export class QuillWriting {
  private readonly ink: Phaser.GameObjects.Image
  private readonly quill: Phaser.GameObjects.Image
  private readonly path: readonly number[]
  private readonly left: number
  private readonly top: number
  private readonly scale: number

  constructor(
    private readonly scene: Phaser.Scene,
    sheet: Phaser.GameObjects.Container,
    private readonly name: string,
    centreX: number,
    baselineY: number,
    maxWidth: number,
    private readonly scratch: () => void,
  ) {
    const { inkKey, quillIcon, quillPoint } = DEED_SIGNING
    const big = textCanvas(scene, DEED_NAME_FONT_KEY, name)
    const fits = big.width <= maxWidth
    const canvas = fits ? big : textCanvas(scene, SIGNATURE_FONT_KEY, name)
    const { base } = fontMetrics(scene, fits ? DEED_NAME_FONT_INFO_KEY : SIGNATURE_FONT_INFO_KEY)
    if (scene.textures.exists(inkKey)) scene.textures.remove(inkKey)
    scene.textures.addCanvas(inkKey, canvas)
    // Only a long name of the widest letters is too wide even in the small hand.
    this.scale = Math.min(1, maxWidth / canvas.width)
    this.left = Math.round(centreX - (canvas.width * this.scale) / 2)
    this.top = Math.round(baselineY - base * this.scale)
    this.path = penPath(inkRows(canvas))
    this.ink = scene.add.image(this.left, this.top, inkKey).setOrigin(0, 0).setScale(this.scale)
    this.ink.setCrop(0, 0, 0, canvas.height)
    this.quill = addIcon(scene, 0, 0, quillIcon).setOrigin(quillPoint.x, quillPoint.y).setVisible(false)
    sheet.add([this.ink, this.quill])
  }

  /** The quill comes in, writes the name and leaves; `then` as it leaves. With reduced motion the name just fades in. */
  write(then: () => void): void {
    if (prefersReducedMotion()) {
      this.showInk(this.path.length)
      this.scene.tweens.add({
        targets: this.ink,
        alpha: { from: 0, to: 1 },
        duration: DEED_SIGNING.quillInMs,
        onComplete: then,
      })
      return
    }
    const { quillFrom, quillInMs } = DEED_SIGNING
    const start = this.pointAt(0)
    this.quill
      .setVisible(true)
      .setAlpha(0)
      .setPosition(start.x + quillFrom.x, start.y + quillFrom.y)
    this.scene.tweens.add({ targets: this.quill, alpha: 1, duration: quillInMs / 2 })
    this.scene.tweens.add({
      targets: this.quill,
      ...start,
      duration: quillInMs,
      ease: 'Quad.easeOut',
      onComplete: () => this.run(then),
    })
  }

  private run(then: () => void): void {
    const pen = { column: 0 }
    const scratches = this.scene.time.addEvent({
      delay: DEED_SIGNING.scratchEveryMs,
      loop: true,
      startAt: DEED_SIGNING.scratchEveryMs,
      callback: this.scratch,
    })
    this.scene.tweens.add({
      targets: pen,
      column: this.path.length - 1,
      duration: writingMs(this.name),
      onUpdate: () => {
        this.showInk(Math.ceil(pen.column))
        const { x, y } = this.pointAt(Math.floor(pen.column))
        this.quill.setPosition(x, y)
      },
      onComplete: () => {
        scratches.remove()
        this.showInk(this.path.length)
        this.leave()
        then()
      },
    })
  }

  private leave(): void {
    const { quillFrom, quillOutMs } = DEED_SIGNING
    this.scene.tweens.add({
      targets: this.quill,
      x: this.quill.x + quillFrom.x,
      y: this.quill.y - quillFrom.y,
      alpha: 0,
      duration: quillOutMs,
      ease: 'Quad.easeIn',
    })
  }

  private showInk(columns: number): void {
    this.ink.setCrop(0, 0, columns, this.ink.height)
  }

  private pointAt(column: number): { x: number; y: number } {
    return {
      x: Math.round(this.left + column * this.scale),
      y: Math.round(this.top + this.path[column]! * this.scale),
    }
  }
}

/** The rows that hold ink in each column of the written name. */
function inkRows(canvas: HTMLCanvasElement): number[][] {
  const { width, height } = canvas
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
  return Array.from({ length: width }, (_, x) =>
    Array.from({ length: height }, (_, y) => y).filter((y) => data[(y * width + x) * CHANNELS + ALPHA]! > 0),
  )
}
