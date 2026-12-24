import Phaser from 'phaser'
import { BAKED_CHARACTER_PREFIX } from '../../constants/character'
import { DEPTH } from '../../constants/depth'
import { WATER_MIRROR } from '../../constants/water'
import type { Area } from './mirrorPieces'
import { isWaterAt, type WaterMap } from './waterMap'

/** The picture starts this small: it takes the water picture's size the first time someone comes by. */
const START_PX = 64
/** Nobody mirrored: a place no px of the world is in. */
const NOWHERE: Area = { x: 1e6, y: 1e6, width: 1, height: 1 }

/** Whoever stands or walks by the water, turned over at their feet into a picture the size of the water's. */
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
    this.texture = scene.textures.addDynamicTexture(key, START_PX, START_PX)!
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
    if (texture.width !== area.width || texture.height !== area.height) texture.setSize(area.width, area.height)
    this.area = { ...area }
    texture.clear()
    for (const { texture: sheet, frame, x, y, originX, originY, flipX } of near)
      texture.stamp(sheet.key, frame.name, Math.round(x) - area.x, Math.round(y) - area.y + WATER_MIRROR.feetDropPx, {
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

/** Whether something in the scene is a character on the map (farmer, visitor or villager). */
export function isFigure(child: Phaser.GameObjects.GameObject): child is Phaser.GameObjects.Sprite {
  const sprite = child as Phaser.GameObjects.Sprite
  // The farmer's see-through copy draws higher up.
  return sprite.texture?.key.startsWith(BAKED_CHARACTER_PREFIX) === true && sprite.depth < DEPTH.farmerGhost
}
