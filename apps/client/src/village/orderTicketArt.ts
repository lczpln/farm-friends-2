import Phaser from 'phaser'
import { BUTTON_FONT_KEY } from '../constants/entry'
import { CARPENTRY_SCENE } from '../constants/entryArt'
import { ORDERS_LOOK, ORDERS_TEXT } from '../constants/orders'
import { addScreenText } from '../ui/paperSlice'

/** A ticket's two halves: the ask, and the stub that tears off with the pay. */
export type TicketHalf = 'body' | 'stub'

/** A pixel counts as inside a shape by its centre. */
const PIXEL_CENTRE = 0.5
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

export const halfWidth = (half: TicketHalf): number =>
  half === 'body' ? ORDERS_LOOK.ticket.bodyWidth : ORDERS_LOOK.ticket.stubWidth

/** Whether a pixel of a half is paper: round outer corners, a notch at each end of the perforation, holes along it. */
function isPaper(half: TicketHalf, x: number, y: number): boolean {
  const { height, corner, notch, hole } = ORDERS_LOOK.ticket
  const width = halfWidth(half)
  if (x < 0 || y < 0 || x >= width || y >= height) return false
  const fromOuter = half === 'body' ? x : width - 1 - x
  const row = Math.min(y, height - 1 - y)
  if (fromOuter < (corner[row] ?? 0)) return false
  const fromJoint = width - PIXEL_CENTRE - fromOuter
  const middle = y + PIXEL_CENTRE
  const within = (centre: number, radius: number) => Math.hypot(fromJoint, middle - centre) < radius
  if (within(0, notch) || within(height, notch)) return false
  for (let centre: number = hole.first; centre < height - hole.last; centre += hole.step) {
    if (within(centre, hole.radius)) return false
  }
  return true
}

/**
 * One half of a ticket cut from the parchment, painted once per place on the board. Whole, the joint wears no outline,
 * so the two halves read as one paper; `torn`, it does.
 */
export function ensureTicketHalf(scene: Phaser.Scene, half: TicketHalf, index: number, torn: boolean): string {
  const place = index % ORDERS_LOOK.cuts.length
  const key = `encomenda-${half}-${place}${torn ? '-rasgado' : ''}`
  if (scene.textures.exists(key)) return key
  const { height, outline, stubTint } = ORDERS_LOOK.ticket
  const width = halfWidth(half)
  const canvas = scene.textures.createCanvas(key, width, height)
  if (!canvas) throw new Error(`cannot make texture "${key}"`)
  const context = canvas.getContext()
  const parchment = scene.textures.get(CARPENTRY_SCENE.paper).getSourceImage() as HTMLImageElement
  const from = ORDERS_LOOK.cuts[place]![half]
  context.drawImage(parchment, from.x, from.y, width, height, 0, 0, width, height)
  if (half === 'stub') {
    context.globalCompositeOperation = 'multiply'
    context.fillStyle = stubTint
    context.fillRect(0, 0, width, height)
    context.globalCompositeOperation = 'source-over'
  }
  context.fillStyle = outline
  const acrossJoint = (x: number) => (half === 'body' ? x >= width : x < 0)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isPaper(half, x, y)) context.clearRect(x, y, 1, 1)
      else if (NEIGHBOURS.some(([dx, dy]) => !isPaper(half, x + dx, y + dy) && (torn || !acrossJoint(x + dx)))) {
        context.fillRect(x, y, 1, 1)
      }
    }
  }
  canvas.refresh()
  return key
}

/**
 * The rubber stamp painted once into its own texture, so it turns as one picture: the word in a double round frame,
 * with scratches where the ink did not take.
 */
export function ensureOrderStamp(scene: Phaser.Scene): string {
  const { key, colour, padX, height, lines, worn } = ORDERS_LOOK.stamp
  if (scene.textures.exists(key)) return key
  const word = addScreenText(scene, BUTTON_FONT_KEY, ORDERS_TEXT.done)
    .setTintMode(Phaser.TintModes.FILL)
    .setTint(colour)
  const width = Math.ceil(word.width) + padX * 2
  const frame = scene.make.graphics({}, false).fillStyle(colour)
  for (const line of lines) roundFrame(frame, width, height, line.inset, line.width)
  const scratches = scene.make.graphics({}, false).fillStyle(0xffffff)
  const dice = new Phaser.Math.RandomDataGenerator([worn.seed])
  for (let i = 0; i < worn.count; i++) {
    scratches.fillRect(dice.between(0, width), dice.between(0, height), dice.between(1, worn.longest), 1)
  }
  const texture = scene.textures.addDynamicTexture(key, width, height)
  if (!texture) throw new Error(`cannot make texture "${key}"`)
  texture.draw(frame, 0, 0)
  texture.draw(word, padX, Math.round((height - word.height) / 2))
  texture.erase(scratches, 0, 0)
  texture.render()
  for (const part of [word, frame, scratches]) part.destroy()
  return key
}

/** How far a frame's corner is cut, and the dot that joins its two sides there (screen px). */
const FRAME_CORNER = { cut: 3, dot: 2, inset: 1 } as const

/** A rectangle's outline `inset` px inside the picture, its corners rounded by one dot. */
function roundFrame(g: Phaser.GameObjects.Graphics, width: number, height: number, inset: number, line: number): void {
  const { cut, dot, inset: dotInset } = FRAME_CORNER
  const [right, bottom] = [width - inset, height - inset]
  const [across, down] = [width - (inset + cut) * 2, height - (inset + cut) * 2]
  g.fillRect(inset + cut, inset, across, line).fillRect(inset + cut, bottom - line, across, line)
  g.fillRect(inset, inset + cut, line, down).fillRect(right - line, inset + cut, line, down)
  for (const x of [inset + dotInset, right - dotInset - dot]) {
    for (const y of [inset + dotInset, bottom - dotInset - dot]) g.fillRect(x, y, dot, dot)
  }
}
