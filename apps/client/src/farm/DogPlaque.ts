import type Phaser from 'phaser'
import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import { PLAQUE_FONT_KEY } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'
import { pictureCanvas, textCanvas } from '../ui/kit/domPictures'

// The gable on casinha-cachorro, in source pixels from the top left of its frame.
// Draw the lettering at 2x to retain every stroke, then project each column onto the façade.
const GABLE = { x: 31, y: 26, width: 32, height: 10 }
const SCALE = 2
const WIDTH = GABLE.width * SCALE
const HEIGHT = GABLE.height * SCALE
const SLOPE = TILE_HEIGHT / TILE_WIDTH
const KEY = 'doghouse-plaque'

export class DogPlaque {
  private readonly texture: Phaser.Textures.CanvasTexture
  private readonly sign: Phaser.GameObjects.Image
  private name = ''

  constructor(private readonly scene: Phaser.Scene) {
    this.texture = scene.textures.createCanvas(KEY, WIDTH, HEIGHT + Math.ceil(WIDTH * SLOPE))!
    this.sign = scene.add.image(0, 0, KEY)
  }

  write(name: string) {
    if (name === this.name) return false
    this.name = name
    const board = document.createElement('canvas')
    board.width = WIDTH
    board.height = HEIGHT
    const ctx = board.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    const wood = pictureCanvas(this.scene, ENTRY_SCENE.button)
    ctx.fillStyle = '#37170f'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    ctx.drawImage(wood, 1, 1, wood.width - 2, Math.floor(wood.height / 2), 2, 2, WIDTH - 4, HEIGHT - 5)
    ctx.fillStyle = '#54221a66'
    ctx.fillRect(2, 2, WIDTH - 4, HEIGHT - 5)
    const text = textCanvas(this.scene, PLAQUE_FONT_KEY, name.toLocaleUpperCase('pt-BR'))
    const width = Math.min(WIDTH - 8, text.width)
    // Keep the accents above A and the cedilla below C inside the board.
    ctx.drawImage(text, Math.round((WIDTH - width) / 2), 0, width, text.height)
    const out = this.texture.getContext()
    out.clearRect(0, 0, WIDTH, this.texture.height)
    for (let x = 0; x < WIDTH; x++) out.drawImage(board, x, 0, 1, HEIGHT, x, 2 * Math.floor((x * SLOPE) / 2), 1, HEIGHT)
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
        house.x + (GABLE.x - house.displayOriginX) * house.scaleX,
        house.y + (GABLE.y - house.displayOriginY) * house.scaleY,
      )
  }

  destroy() {
    this.sign.destroy()
    this.scene.textures.remove(KEY)
  }
}
