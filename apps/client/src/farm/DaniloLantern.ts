import type Phaser from 'phaser'
import { DANILO_LANTERN } from '../constants/danilo'
import { LIGHT_MAP_DEPTH, type LightKind } from '../constants/lighting'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { RemoteFigure } from '../net/RemoteFarmers'

/** Lights that walk with a target (WorldLighting.carryLights); the returned call puts them out. */
export type CarryLights = (
  target: ScreenPoint,
  lights: readonly { kind: LightKind; x: number; y: number }[],
) => () => void

const FLAME_TEXTURE = 'danilo-chama'

/**
 * The lantern Danilo carries (critic r2): its light and an additive warm pool follow the glass of the frame on show,
 * and a small flame core is drawn over it, above the night, while the glass faces the camera.
 */
export class DaniloLantern {
  private readonly glass: ScreenPoint = { x: 0, y: 0 }
  private readonly ground: ScreenPoint = { x: 0, y: 0 }
  private readonly flame: Phaser.GameObjects.Image
  private readonly putOut: (() => void)[]

  constructor(
    scene: Phaser.Scene,
    private readonly body: RemoteFigure,
    carryLights: CarryLights,
  ) {
    ensureFlameTexture(scene)
    this.flame = scene.add.image(0, 0, FLAME_TEXTURE).setDepth(LIGHT_MAP_DEPTH + DANILO_LANTERN.flameOverLightMap)
    this.follow()
    this.putOut = [carryLights(this.glass, DANILO_LANTERN.glass), carryLights(this.ground, DANILO_LANTERN.ground)]
  }

  /** Once a frame, after the figure is drawn. */
  follow(): void {
    const foot = this.body.foot
    const point = this.body.pointOf(DANILO_LANTERN.point)
    this.glass.x = point?.x ?? foot.x + DANILO_LANTERN.fallback.x
    this.glass.y = point?.y ?? foot.y + DANILO_LANTERN.fallback.y
    this.ground.x = this.glass.x
    this.ground.y = foot.y
    this.flame.setPosition(Math.round(this.glass.x), Math.round(this.glass.y)).setVisible(point?.front ?? false)
  }

  destroy(): void {
    for (const putOut of this.putOut) putOut()
    this.flame.destroy()
  }
}

/** The flame's core as a pixel texture: light yellow, an amber halo one px around it. */
function ensureFlameTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(FLAME_TEXTURE)) return
  const { coreWidth, coreHeight, halo, core, haloColour } = DANILO_LANTERN.flame
  const graphics = scene.add.graphics()
  graphics.fillStyle(haloColour).fillRect(0, 0, coreWidth + halo * 2, coreHeight + halo * 2)
  graphics.fillStyle(core).fillRect(halo, halo, coreWidth, coreHeight)
  graphics.generateTexture(FLAME_TEXTURE, coreWidth + halo * 2, coreHeight + halo * 2)
  graphics.destroy()
}
