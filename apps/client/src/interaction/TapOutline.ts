import { placePlotMark } from '../farm/plotSpace'
import { TILE_HEIGHT, TILE_WIDTH, tileToWorld, vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { TAP_OUTLINE } from '../constants/interaction'
import { paintDiamondTexture } from '../work/workMarkTextures'
import { leanWith } from '../world/leaningImage'
import { bendWith } from '../world/windBend'
import type { OutlineTarget } from './Interactable'

const CELL_CENTRE = 0.5
/** The rim copies sit this far under the sprite, so only their edge shows around it. */
const RIM_DEPTH_BELOW = 0.001
const RIM_DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
]

/**
 * Lights up what a tap opened bubbles on: a light rim around a piece's or a crop's sprite (copies of it filled with
 * one colour, one art px out in eight directions, drawn just under it) and a diamond on a cell of ground. The rim
 * copies are pooled: showing and hiding allocates nothing once the pool has grown to the largest target.
 */
export class TapOutline {
  private readonly cell: Phaser.GameObjects.Image
  private readonly rim: Phaser.GameObjects.Image[] = []
  /** What each rim copy on show is a copy of, and how far under it the copy lies. */
  private readonly sources: { image: Phaser.GameObjects.Image; below: number }[] = []
  private readonly at = vec2()

  constructor(private readonly scene: Phaser.Scene) {
    paintDiamondTexture(
      scene,
      TAP_OUTLINE.cellKey,
      { width: TILE_WIDTH, height: TILE_HEIGHT, ...TAP_OUTLINE.cellShape },
      TAP_OUTLINE,
    )
    this.cell = scene.add.image(0, 0, TAP_OUTLINE.cellKey).setDepth(DEPTH.groundMarkers).setVisible(false)
    // After the scene moved everything: what sways or walks keeps its rim around it.
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.followFrames, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.followFrames, this),
    )
  }

  show(target: OutlineTarget | undefined): void {
    this.hide()
    if (!target) return
    if (target.cell) {
      tileToWorld(target.cell.x + CELL_CENTRE, target.cell.y + CELL_CENTRE, this.at)
      this.at.y -= target.cellLift ?? 0
      const scale = placePlotMark(this.scene, this.cell, this.at, DEPTH.groundMarkers)
      this.cell.setVisible(true).setScale(scale * TAP_OUTLINE.fromScale)
      this.scene.tweens.add({ targets: this.cell, scale, duration: TAP_OUTLINE.inMs, ease: 'Quad.easeOut' })
    }
    let used = 0
    for (const image of target.images ?? []) {
      if (!image.visible) continue
      for (const [dx, dy] of RIM_DIRECTIONS) this.rimCopy(used++, image, dx, dy, target.baseDepth)
    }
  }

  hide(): void {
    this.scene.tweens.killTweensOf(this.cell)
    this.cell.setVisible(false)
    for (const copy of this.rim) copy.setVisible(false)
    this.sources.length = 0
  }

  private followFrames(): void {
    this.sources.forEach(({ image, below }, index) => {
      if (!image.active) return
      const copy = this.rim[index]!
      const [dx, dy] = RIM_DIRECTIONS[index % RIM_DIRECTIONS.length]!
      if (copy.frame !== image.frame) copy.setTexture(image.texture.key, image.frame.name)
      copy
        .setFlip(image.flipX, image.flipY)
        .setPosition(image.x + dx * TAP_OUTLINE.rim, image.y + dy * TAP_OUTLINE.rim)
        .setDepth(image.depth - below)
    })
  }

  private rimCopy(
    index: number,
    image: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite,
    dx: number,
    dy: number,
    baseDepth = image.depth,
  ): void {
    const copy = (this.rim[index] ??= this.scene.add
      .image(0, 0, image.texture.key)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(TAP_OUTLINE.rimColour)
      // A flat rim colour: never shaded by the pieces lighting (world/PieceLighting lights pieces-atlas images).
      .setLighting(false))
    this.sources[index] = { image, below: image.depth - baseDepth + RIM_DEPTH_BELOW }
    copy
      .setTexture(image.texture.key, image.frame.name)
      .setOrigin(image.originX, image.originY)
      .setFlip(image.flipX, image.flipY)
      .setScale(image.scaleX, image.scaleY)
      .setPosition(image.x + dx * TAP_OUTLINE.rim, image.y + dy * TAP_OUTLINE.rim)
      .setDepth(baseDepth - RIM_DEPTH_BELOW)
      .setVisible(true)
    leanWith(copy, image)
    bendWith(copy, image)
  }
}
