import type Phaser from 'phaser'
import { CARPENTRY_SCENE } from '../../constants/entryArt'
import { REPUTATION_BAR, REPUTATION_PAGE } from '../../constants/reputation'
import type { ReputationSide } from './reputationDetails'

const css = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`

/**
 * One side's card of the details page, painted once: a piece of the parchment with round corners and a coloured head.
 * The player's own side (`on`) wears its colour; the other is plain paper under a wooden head.
 */
export function ensureReputationCard(scene: Phaser.Scene, side: ReputationSide, on: boolean): string {
  const key = `reputacao-${side}${on ? '-ativo' : ''}`
  if (scene.textures.exists(key)) return key
  const { width, height, corner, head, cut, outline, tint, offHead } = REPUTATION_PAGE.card
  const canvas = scene.textures.createCanvas(key, width, height)
  if (!canvas) throw new Error(`cannot make texture "${key}"`)
  const context = canvas.getContext()
  const parchment = scene.textures.get(CARPENTRY_SCENE.paper).getSourceImage() as HTMLImageElement
  const from = cut[side]
  context.fillStyle = outline
  context.fillRect(0, 0, width, height)
  context.drawImage(parchment, from.x, from.y, width - 4, height - 4, 2, 2, width - 4, height - 4)
  if (on) {
    context.globalCompositeOperation = 'multiply'
    context.fillStyle = tint[side]
    context.fillRect(2, 2, width - 4, height - 4)
    context.globalCompositeOperation = 'source-over'
  }
  const tones = on ? REPUTATION_BAR.colours[side] : offHead
  const strip = (colour: number, y: number, h: number) => {
    context.fillStyle = css(colour)
    context.fillRect(2, y, width - 4, h)
  }
  strip(tones.body, 2, head - 2)
  strip(tones.light, 2, 2)
  strip(tones.shade, head - 2, 2)
  context.fillStyle = outline
  context.fillRect(0, head, width, 2)
  // The outer corners are round: clear, then the outline steps in.
  corner.forEach((clear, row) => {
    const line = Math.max(2, (corner[row - 1] ?? clear * 2) - clear + 1)
    for (const y of [row, height - 1 - row]) {
      context.clearRect(side === 'bad' ? 0 : width - clear, y, clear, 1)
      context.fillRect(side === 'bad' ? clear : width - clear - line, y, line, 1)
    }
  })
  canvas.refresh()
  return key
}
