import Phaser from 'phaser'
import { FOOT_SHADOW_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import {
  SHADOW_ALPHA,
  SHADOW_CAST_ANGLE_DEG,
  SHADOW_COLOUR,
  SUN_SHADOW_REGISTRY_KEY,
  type SunShadowKey,
} from '../constants/shadow'
import { figureShadowReach } from '../world/sunShadow'

/** The sprite's "up" turned to lie along the ground away from the light: 90 degrees past the cast direction. */
const UPRIGHT_TO_GROUND_DEG = 90
/**
 * Lying along the cast direction, the figure's width runs across it, steeply down the screen; on the iso ground that
 * width is foreshortened, so the silhouette is narrowed to read as a body lying on the ground, not a blob.
 */
const LYING_WIDTH_SCALE = 0.4

/**
 * A moving figure's shadows (Lucas, 2026-12-10: the farmer had none beside the pieces' sun shadows): the round
 * contact shadow under its feet, and its own silhouette laid on the ground away from the light, as long as the
 * pieces' shadows at that hour (GroundShadows writes the sun it baked under to the registry). Follows the figure's
 * frame every update, so the shadow walks and works with it.
 */
export class FigureShadow {
  private readonly foot: Phaser.GameObjects.Image
  private readonly cast: Phaser.GameObjects.Image
  private touchesGround = true

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly figure: Phaser.GameObjects.Sprite,
  ) {
    this.foot = scene.add.image(0, 0, FOOT_SHADOW_KEY).setAlpha(SHADOW_ALPHA).setDepth(DEPTH.shadows)
    this.cast = scene.add
      .image(0, 0, figure.texture.key, figure.frame.name)
      .setTint(SHADOW_COLOUR)
      .setTintMode(Phaser.TintModes.FILL)
      .setDepth(DEPTH.shadows)
  }

  /**
   * Call after the figure moved or changed frame; `groundY` is where its foot touches the ground (below it in a hop).
   * On a room's floor, drawn at `floorDepth`, there is no sun: only the round shadow lies there.
   */
  follow(groundY: number = this.figure.y, floorDepth?: number): void {
    const { figure, cast } = this
    // A figure not drawn yet (its look still baking) casts nothing, its round shadow included.
    this.foot.setPosition(figure.x, groundY).setVisible(figure.visible && this.touchesGround)
    const depth = floorDepth ?? DEPTH.shadows
    if (this.foot.depth !== depth) {
      this.foot.setDepth(depth)
      // A room hides whatever lay on the ground as it opened, this shadow too if they were already in there.
      this.foot.cameraFilter = this.figure.cameraFilter
    }
    const outdoorSun = this.scene.registry.get(SUN_SHADOW_REGISTRY_KEY) as SunShadowKey | undefined
    const sun = floorDepth === undefined ? outdoorSun : undefined
    cast.setVisible(sun !== undefined && figure.visible)
    if (!sun) return
    if (cast.texture !== figure.texture || cast.frame.name !== figure.frame.name)
      cast.setTexture(figure.texture.key, figure.frame.name)
    const reach = figureShadowReach(sun)
    cast
      .setOrigin(figure.originX, figure.originY)
      .setFlipX(figure.flipX)
      .setPosition(figure.x, groundY)
      .setAngle(UPRIGHT_TO_GROUND_DEG + SHADOW_CAST_ANGLE_DEG + sun.turn)
      .setScale(figure.scaleX * LYING_WIDTH_SCALE, figure.scaleY * reach)
      .setAlpha(SHADOW_ALPHA * sun.strength)
  }

  /** Off the ground (in a saddle) a figure has no round shadow of its own, only its silhouette. */
  setTouchesGround(touches: boolean): void {
    this.touchesGround = touches
  }

  /** Sizes the round shadow with a figure that grows or shrinks from its feet (a visitor arriving or leaving). */
  scaleFoot(scale: number): void {
    this.foot.setScale(scale)
  }

  destroy(): void {
    this.foot.destroy()
    this.cast.destroy()
  }
}
