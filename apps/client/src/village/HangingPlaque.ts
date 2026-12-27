import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import type Phaser from 'phaser'
import { ANA_SHOP } from '../constants/anaShop'
import { PLAQUE_FONT_KEY } from '../constants/entry'
import { VILLAGE_SCENE } from '../constants/entryArt'
import { HANGING_PLAQUE, CLOSED_PLAQUE_TEXT } from '../constants/village'
import { pictureCanvas, textCanvas } from '../ui/kit/domPictures'

const colourOf = (colour: number) => '#' + colour.toString(16).padStart(6, '0')
const SLOPE = TILE_HEIGHT / TILE_WIDTH
const KEYS = { closed: 'vila-fechado-fachada', lessons: 'vila-aulas-lateral' } as const

/** Paint each label on the atelier plank before projecting it onto its wall. */
function paintedPlank(scene: Phaser.Scene, lessons: boolean): HTMLCanvasElement {
  const wood = pictureCanvas(scene, VILLAGE_SCENE.closedPlank)
  const sign = ANA_SHOP.lessons
  const plank = lessons ? document.createElement('canvas') : wood
  const ctx = plank.getContext('2d')!
  if (lessons) {
    plank.width = sign.width
    plank.height = sign.height
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(wood, 0, 0, plank.width, plank.height)
    ctx.shadowColor = colourOf(HANGING_PLAQUE.twine)
    ctx.shadowOffsetY = 1
  }
  const lines = lessons ? [sign.name, sign.subject] : [CLOSED_PLAQUE_TEXT]
  const row = plank.height / lines.length
  lines.forEach((line, index) => {
    const letters = textCanvas(scene, PLAQUE_FONT_KEY, line.toLocaleUpperCase('pt-BR'))
    // Each glyph pixel in the original font is two texels wide. Halve the long line without dropping strokes.
    const width = index ? letters.width / 2 : letters.width
    const x = Math.round((plank.width - width) / 2)
    const y = Math.round(row * index + (row - letters.height) / 2) + (lessons ? -1 : HANGING_PLAQUE.textNudgeY)
    ctx.drawImage(letters, x, y, width, letters.height)
  })
  return plank
}

/** The doors slope down to the right. Ana's lesson sign hangs on the opposite wall. Cache one texture per sign. */
export function plaqueTexture(scene: Phaser.Scene, kind: keyof typeof KEYS): string {
  const key = KEYS[kind]
  if (scene.textures.exists(key)) return key
  const lessons = kind === 'lessons'
  const { drop, inset, twine, twineWidth, nail, nailSize, cord } = HANGING_PLAQUE
  const plank = paintedPlank(scene, lessons)
  const { width, height } = plank
  const center = width / 2
  const slope = lessons ? -SLOPE : SLOPE
  const top = (x: number) => drop + Math.floor((x - center) * slope)
  // Leave room at both ends for the high corner, the nail head and the low corner.
  const left = top(0)
  const right = top(width - 1)
  const pad = Math.max(nailSize / 2, -left, -right)
  const texture = scene.textures.createCanvas(key, width, pad + Math.max(left, right) + height)!
  const ctx = texture.getContext()
  ctx.lineWidth = twineWidth
  const string = (colour: number, offset: number) => {
    ctx.strokeStyle = colourOf(colour)
    ctx.beginPath()
    ctx.moveTo(inset, pad + top(inset) + twineWidth)
    ctx.lineTo(center, pad + offset)
    ctx.lineTo(width - inset, pad + top(width - inset) + twineWidth)
    ctx.stroke()
  }
  string(twine, 0)
  if (lessons) string(cord, twineWidth)
  ctx.fillStyle = colourOf(nail)
  ctx.fillRect(center - nailSize / 2, pad - nailSize / 2, nailSize, nailSize)
  // Shift whole columns so the lettering and side edges stay upright.
  for (let x = 0; x < width; x++) ctx.drawImage(plank, x, 0, 1, height, x, pad + top(x), 1, height)
  texture.refresh()
  return key
}
