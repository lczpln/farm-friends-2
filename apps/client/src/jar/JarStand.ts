import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import type { LightKind } from '../constants/lighting'
import { JAR_FLIGHT, JAR_LIGHTS, PORCH_JAR } from '../constants/porchJar'
import { SHADOW_ALPHA, SUN_SHADOW_REGISTRY_KEY, type SunShadowKey } from '../constants/shadow'
import { depthOfFoot } from '../world/depth'
import { hangOnPiece, type Hung } from '../world/hangOnPiece'
import type { WorldLighting } from '../world/WorldLighting'
import type { Spot } from './jarFlight'

/** Draw order on the porch, each a step over the house (PORCH_JAR.overHouse). */
const STEP = { shadow: 1, jar: 2, nightGlass: 3, resting: 4 } as const

/**
 * The jar itself on the farmhouse porch (#206): it goes along when the owner moves the house, its glass darkens at night
 * so what glows in it reads, it rocks as it opens or is touched, and its fireflies light the boards.
 */
export class JarStand {
  /** Its foot in the world. */
  readonly foot: Spot = { x: 0, y: 0 }
  /** What a finger touches. */
  readonly glass: Phaser.GameObjects.Image
  private readonly shadow: Hung
  private readonly jar: Hung
  private readonly nightGlass: Hung
  private rockedAt = -Infinity
  private light: { kind: LightKind; putOut: () => void } | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly house: Phaser.GameObjects.Image,
    private readonly lighting: WorldLighting,
  ) {
    const image = (frame: string) => scene.add.image(0, 0, PIECES_ATLAS_KEY, frame)
    this.shadow = this.hang(image(PORCH_JAR.shadowFrame).setLighting(false), STEP.shadow)
    this.glass = image(PORCH_JAR.frame)
    this.jar = this.hang(this.glass, STEP.jar)
    this.nightGlass = this.hang(image(PORCH_JAR.nightFrame), STEP.nightGlass)
    this.update(0)
  }

  /** The depth of those resting on it... */
  get restingDepth(): number {
    return this.house.depth + STEP.resting * PORCH_JAR.overHouse
  }

  /** ...and of those leaving it over the porch. */
  get leavingDepth(): number {
    return Math.max(this.house.depth, depthOfFoot(this.foot.y)) + PORCH_JAR.leaveOver
  }

  /** It rocks for a moment. */
  rock(): void {
    this.rockedAt = this.scene.time.now
  }

  /** Once a frame: so many fireflies wait in it now. */
  update(fireflies: number): void {
    const { at } = PORCH_JAR
    this.foot.x = this.house.x + at.x
    this.foot.y = this.house.y + at.y
    const { stirMs, rock } = JAR_FLIGHT
    const age = this.scene.time.now - this.rockedAt
    const x = at.x + (age < stirMs ? Math.round(Math.sin(age / rock.everyMs) * rock.px) : 0)
    this.jar.x = x
    this.nightGlass.x = x
    this.nightGlass.alpha = Math.min(1, this.lighting.hour.lights)
    const sun = this.scene.registry.get(SUN_SHADOW_REGISTRY_KEY) as SunShadowKey | undefined
    this.shadow.alpha = SHADOW_ALPHA * (sun?.strength ?? 1)
    this.shine(JAR_LIGHTS.find(({ from }) => fireflies >= from)?.kind)
  }

  private hang(image: Phaser.GameObjects.Image, step: number): Hung {
    return hangOnPiece(this.house, image, { ...PORCH_JAR.at, over: step * PORCH_JAR.overHouse })
  }

  private shine(kind: LightKind | undefined): void {
    if (this.light?.kind === kind) return
    this.light?.putOut()
    this.light = kind && { kind, putOut: this.lighting.carryLights(this.foot, [{ kind, x: 0, y: 0 }]) }
  }
}
