import type Phaser from 'phaser'
import { CARPENTRY_SCENE } from '../../constants/entryArt'
import { REPUTATION_PAGE } from '../../constants/reputation'
import type { ReputationSide } from './reputationDetails'

const LINE = REPUTATION_PAGE.card.line

/**
 * The details page's card, painted once per side: a piece of the parchment in the side's colour, with the open tab one
 * piece with it and the closed one behind, lower and darker.
 */
export function ensureReputationCard(scene: Phaser.Scene, side: ReputationSide, width: number, height: number): string {
  const key = `reputacao-${side}-${height}`
  if (scene.textures.exists(key)) return key
  const { tab, closedDrop, corner, cut, outline, tint, closedTint } = REPUTATION_PAGE.card
  const canvas = scene.textures.createCanvas(key, width, height)
  if (!canvas) throw new Error(`cannot make texture "${key}"`)
  const context = canvas.getContext()
  const parchment = scene.textures.get(CARPENTRY_SCENE.paper).getSourceImage() as HTMLImageElement
  const half = width / 2
  /** A piece of outlined paper: a tab is round at its top and open at its foot, the body is round at its foot. */
  const paper = (x: number, y: number, w: number, h: number, colour: string, isTab: boolean) => {
    context.fillStyle = outline
    context.fillRect(x, y, w, h)
    const [ix, iy, iw, ih] = [x + LINE, y + LINE, w - 2 * LINE, h - (isTab ? LINE : 2 * LINE)]
    context.drawImage(parchment, cut.x + ix, cut.y + iy, iw, ih, ix, iy, iw, ih)
    context.globalCompositeOperation = 'multiply'
    context.fillStyle = colour
    context.fillRect(ix, iy, iw, ih)
    context.globalCompositeOperation = 'source-over'
    context.fillStyle = outline
    corner.forEach((clear, row) => {
      const line = Math.max(LINE, (corner[row - 1] ?? clear * 2) - clear + 1)
      const at = isTab ? y + row : y + h - 1 - row
      context.clearRect(x, at, clear, 1)
      context.clearRect(x + w - clear, at, clear, 1)
      context.fillRect(x + clear, at, line, 1)
      context.fillRect(x + w - clear - line, at, line, 1)
    })
  }
  const openX = side === 'bad' ? 0 : half
  // The two tabs share the line between them.
  paper(side === 'bad' ? half - LINE : 0, closedDrop, half + LINE, tab, closedTint, true)
  paper(0, tab, width, height - tab, tint[side], false)
  // The open tab runs into the body, over its top line.
  paper(openX, 0, half, tab + LINE, tint[side], true)
  canvas.refresh()
  return key
}
