import Phaser from 'phaser'
import { BAKED_CHARACTER_PREFIX } from '../../constants/character'
import { DEPTH } from '../../constants/depth'
import { WATER_MIRROR } from '../../constants/water'
import { joinAreas, type Area } from './mirrorPieces'
import { isWaterAt, type WaterMap } from './waterMap'

/** The picture starts this small and grows by as much, to hold everyone near the water in view. */
const SIZE_STEP_PX = 64
/** Nobody mirrored: a place no px of the world is in. */
const NOWHERE: Area = { x: 1e6, y: 1e6, width: 1, height: 1 }

/** Whoever stands or walks by the water, turned over at their feet into a picture just large enough for them. */
export class MirroredPeople {
  readonly texture: Phaser.Textures.DynamicTexture
  /** The world px the picture covers; nowhere while it is empty. */
  area: Readonly<Area> = NOWHERE
  private figures: readonly Phaser.GameObjects.Sprite[] = []

  constructor(
    scene: Phaser.Scene,
    key: string,
    private readonly water: WaterMap,
  ) {
    this.texture = scene.textures.addDynamicTexture(key, SIZE_STEP_PX, SIZE_STEP_PX)!
    this.texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
  }

  /** Who is on the map now. */
  watch(figures: readonly Phaser.GameObjects.Sprite[]): void {
    this.figures = figures
  }

  /** Draws those near the water that `area` shows. */
  draw(area: Area): void {
    const near = this.figures.filter((figure) => this.isMirrored(figure, area))
    if (near.length === 0) {
      this.area = NOWHERE
      return
    }
    const { texture } = this
    const { x: left, y: top, width: wide, height: tall } = near.map(mirrorOf).reduce(joinAreas)
    // It never shrinks back: a new size is a new picture.
    const width = Math.max(texture.width, Math.ceil(wide / SIZE_STEP_PX) * SIZE_STEP_PX)
    const height = Math.max(texture.height, Math.ceil(tall / SIZE_STEP_PX) * SIZE_STEP_PX)
    if (texture.width !== width || texture.height !== height) texture.setSize(width, height)
    this.area = { x: left, y: top, width, height }
    texture.clear()
    for (const { texture: sheet, frame, x, y, originX, originY, flipX } of near)
      texture.stamp(sheet.key, frame.name, Math.round(x) - left, Math.round(y) - top + WATER_MIRROR.feetDropPx, {
        originX,
        originY,
        scaleX: flipX ? -1 : 1,
        scaleY: -1,
      })
    texture.render()
  }

  private isMirrored({ active, visible, x, y }: Phaser.GameObjects.Sprite, area: Area): boolean {
    const { reachPx, besidePx } = WATER_MIRROR
    if (!active || !visible) return false
    if (x < area.x - besidePx || x > area.x + area.width + besidePx) return false
    if (y < area.y - reachPx || y > area.y + area.height + besidePx) return false
    return this.hasWaterBelow(x, y)
  }

  /** Whether water lies in the strip a figure standing here is mirrored in. */
  private hasWaterBelow(x: number, y: number): boolean {
    const { reachPx, bodyHalfPx, probeStepPx } = WATER_MIRROR
    for (const dx of [-bodyHalfPx, 0, bodyHalfPx])
      for (let dy = 0; dy < reachPx; dy += probeStepPx) if (isWaterAt(this.water, x + dx, y + dy)) return true
    return false
  }
}

/** Where a figure's mirror falls (world px). */
function mirrorOf({ x, y, originX, originY, flipX, frame }: Phaser.GameObjects.Sprite): Area {
  const { realWidth: width, realHeight: height } = frame
  const left = Math.round(x) - Math.ceil((flipX ? 1 - originX : originX) * width)
  const top = Math.round(y) + WATER_MIRROR.feetDropPx - Math.ceil((1 - originY) * height)
  return { x: left, y: top, width, height }
}

/** Whether something in the scene is a character on the map (farmer, visitor or villager). */
export function isFigure(child: Phaser.GameObjects.GameObject): child is Phaser.GameObjects.Sprite {
  const sprite = child as Phaser.GameObjects.Sprite
  // The farmer's see-through copy draws higher up.
  return sprite.texture?.key.startsWith(BAKED_CHARACTER_PREFIX) === true && sprite.depth < DEPTH.farmerGhost
}
