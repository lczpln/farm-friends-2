import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { THIRST } from '../constants/farm'
import { iconFrame } from '../ui/icons'
import { keepOver } from '../world/hangOnPiece'

const CELL_CENTRE = 0.5
const ORIGIN = tileToWorld(0, 0, vec2())
const ONE_TILE = tileToWorld(1, 0, vec2())
/** One tile's step on the screen, with the iso ground's halved height undone. */
const TILE_STEP = Math.hypot(ONE_TILE.x - ORIGIN.x, (ONE_TILE.y - ORIGIN.y) * 2)

/** A world offset on the ground measured in tiles (the iso diamond made round). */
function groundTiles(dx: number, dy: number): number {
  return Math.hypot(dx, dy * 2) / TILE_STEP
}

interface Sign {
  image: Phaser.GameObjects.Image
  /** Where it rests (its bob is added on top). */
  restY: number
  /** The cell's middle on the ground (world px), to keep it off the farmer. */
  groundX: number
  groundY: number
  thirsty: boolean
}

/**
 * The drops over thirsty crops (audit 01, 4.1a): one pooled image per cell that needs it, standing over the plant's
 * top and bobbing together on one shared beat; a grown plant also leans to a drier tone (a seed keeps its colours).
 * A drop hides near the farmer (never on him while he works) and for a moment around a harvest (never over the stars).
 */
export class ThirstSigns {
  private readonly signs = new Map<string, Sign>()
  private bobOffset = 0
  private quietUntil = 0
  private readonly scratch = vec2()

  constructor(private readonly scene: Phaser.Scene) {
    const beat = { t: 0 }
    scene.tweens.add({
      targets: beat,
      t: 1,
      duration: THIRST.bobMs,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onUpdate: () => this.bob(Math.round(beat.t) * THIRST.bob),
    })
  }

  /** Cells whose crop is thirsty, shown or hidden for the moment (scripted checks). */
  get thirstyCells(): string[] {
    return [...this.signs].filter(([, sign]) => sign.thirsty).map(([key]) => key)
  }

  /** Marks the crop image of a cell thirsty or not; `grown` plants also take the dry tint. */
  set(key: string, plant: Phaser.GameObjects.Image, thirsty: boolean, grown: boolean): void {
    if (thirsty && grown) plant.setTint(THIRST.tint)
    else plant.clearTint()
    const existing = this.signs.get(key)
    if (!thirsty) {
      if (existing) existing.thirsty = false
      return
    }
    const sign = existing ?? this.newSign(key, plant)
    sign.thirsty = true
    sign.restY = Math.round(plant.y - plant.displayOriginY - THIRST.gap)
    sign.image.setPosition(plant.x, sign.restY - this.bobOffset)
  }

  hide(key: string, plant?: Phaser.GameObjects.Image): void {
    plant?.clearTint()
    const sign = this.signs.get(key)
    if (!sign) return
    sign.thirsty = false
    sign.image.setVisible(false)
  }

  /** A crop was just pulled: the drops step aside while its stars show. */
  quiet(now: number): void {
    this.quietUntil = now + THIRST.quietAfterHarvestMs
  }

  /** Each frame: shows the drops that are not near the farmer's foot (world px), unless quiet. */
  update(now: number, farmerX: number, farmerY: number): void {
    const quiet = now < this.quietUntil
    for (const sign of this.signs.values()) {
      const shown =
        sign.thirsty && !quiet && groundTiles(sign.groundX - farmerX, sign.groundY - farmerY) > THIRST.hideNearTiles
      if (sign.image.visible !== shown) sign.image.setVisible(shown)
    }
  }

  private bob(offset: number): void {
    if (offset === this.bobOffset) return
    this.bobOffset = offset
    for (const sign of this.signs.values()) sign.image.setY(sign.restY - offset)
  }

  private newSign(key: string, plant: Phaser.GameObjects.Image): Sign {
    const [u, v] = key.split(',').map(Number) as [number, number]
    const ground = tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, this.scratch)
    const image = this.scene.add
      .image(0, 0, ICONS_KEY, iconFrame(this.scene, THIRST.icon))
      .setOrigin(0.5, THIRST.iconBottom)
      .setVisible(false)
    keepOver(plant, image, 1)
    const sign = { image, restY: 0, groundX: ground.x, groundY: ground.y, thirsty: false }
    this.signs.set(key, sign)
    return sign
  }
}
