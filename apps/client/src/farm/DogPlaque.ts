import type Phaser from 'phaser'
import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import { PLAQUE_FONT_KEY } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'
import { pictureCanvas, textCanvas } from '../ui/kit/domPictures'

// The gable on casinha-cachorro, in source pixels from the top left of its frame.
// Draw the lettering at 2x to retain every stroke, then project each column onto the façade.
const GABLE = { x: 31, y: 26, width: 32, height: 10 }
export const PORCH_PLAQUE = { x: 76, y: 150, width: 46 }
const SCALE = 2
const WIDTH = GABLE.width * SCALE
const HEIGHT = GABLE.height * SCALE
const SLOPE = TILE_HEIGHT / TILE_WIDTH
const KEY = 'doghouse-plaque'

export class DogPlaque {
  private readonly texture: Phaser.Textures.CanvasTexture
  private readonly sign: Phaser.GameObjects.Image
  private name = ''

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly porch = false,
  ) {
    const key = porch ? 'porch-plaque' : KEY
    const width = this.width
    this.texture = scene.textures.createCanvas(key, width, HEIGHT + Math.ceil(width * SLOPE))!
    this.sign = scene.add.image(0, 0, key)
  }

  private get width() {
    return this.porch ? PORCH_PLAQUE.width * SCALE : WIDTH
  }

  write(name: string) {
    const span = this.width
    if (name === this.name) return false
    this.name = name
    const board = document.createElement('canvas')
    board.width = span
    board.height = HEIGHT
    const ctx = board.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    const wood = pictureCanvas(this.scene, ENTRY_SCENE.button)
    ctx.fillStyle = '#37170f'
    ctx.fillRect(0, 0, span, HEIGHT)
    ctx.drawImage(wood, 1, 1, wood.width - 2, Math.floor(wood.height / 2), 2, 2, span - 4, HEIGHT - 5)
    ctx.fillStyle = '#54221a66'
    ctx.fillRect(2, 2, span - 4, HEIGHT - 5)
    const text = textCanvas(this.scene, PLAQUE_FONT_KEY, name.toLocaleUpperCase('pt-BR'))
    const width = Math.min(span - 8, text.width)
    // Keep the accents above A and the cedilla below C inside the board.
    ctx.drawImage(text, Math.round((span - width) / 2), 0, width, text.height)
    const out = this.texture.getContext()
    out.clearRect(0, 0, span, this.texture.height)
    for (let x = 0; x < span; x++) out.drawImage(board, x, 0, 1, HEIGHT, x, 2 * Math.floor((x * SLOPE) / 2), 1, HEIGHT)
    this.texture.refresh()
    return true
  }

  follow(house: Phaser.GameObjects.Image, ready: boolean) {
    this.sign.setVisible(ready && house.visible)
    if (!this.sign.visible) return
    if (this.sign.depth !== house.depth + 0.1) this.sign.setDepth(house.depth + 0.1)
    this.sign
      .setAlpha(house.alpha)
      .setScale(house.scaleX / SCALE, house.scaleY / SCALE)
      .setPosition(
        house.x + ((this.porch ? PORCH_PLAQUE.x : GABLE.x) - house.displayOriginX) * house.scaleX,
        house.y + ((this.porch ? PORCH_PLAQUE.y : GABLE.y) - house.displayOriginY) * house.scaleY,
      )
  }

  destroy() {
    this.sign.destroy()
    this.scene.textures.remove(this.porch ? 'porch-plaque' : KEY)
  }
}
