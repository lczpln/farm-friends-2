import { MOVABLE_FRAMES } from '@ff2/shared'
import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { PIECE_LIGHTS } from '../constants/lighting'
import { LAMP_LIGHTS, PAINTED_LIGHT, type LampLight } from '../constants/pieceLighting'
import { installPieceLighting, setPieceSun } from './pieceLightShader'
import { lampThroughTint, pieceSunAt } from './pieceSun'
import { pieceNameOf } from './pieceName'

/** A lamp on a piece and the Phaser light it shines with at night. */
interface PlacedLamp {
  look: LampLight
  light: Phaser.GameObjects.Light
  follow?: () => void
}

/** Anything drawn from a texture that can be lit by its normal map. */
type Lightable = Phaser.GameObjects.GameObject & {
  texture?: Phaser.Textures.Texture
  setLighting?: (on: boolean) => unknown
}

const grey = (share: number): number => {
  const value = Math.round(share * 255)
  return (value << 16) | (value << 8) | value
}

/**
 * Lights every piece, crop and wind frame of the pieces atlas by its normal map (the atlas is atelier's de-lit colour
 * with its normals, see constants/pieceLighting): the hour's sun and, at night, the pieces' lamps. Owned by
 * WorldLighting, which tells it the hour.
 */
export class PieceLighting {
  private readonly lamps = new Set<PlacedLamp>()
  private readonly carried = new Set<() => void>()
  /** The minute and night strength the sun and lamps were last set for; NaN forces a set. */
  private readonly last = { minute: NaN, lights: NaN, tint: NaN }

  constructor(private readonly scene: Phaser.Scene) {
    installPieceLighting(scene.game)
    scene.lights.enable().setAmbientColor(grey(PAINTED_LIGHT.ambient))
    for (const child of scene.children.list) this.light(child)
    // Everything drawn from the pieces atlas later (crops, falling logs, wind sprites) is lit as it is added.
    const onAdded = (child: Phaser.GameObjects.GameObject) => this.light(child)
    scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded),
    )
  }

  /** Adds the lamps of every piece that carries some (PIECE_LIGHTS kinds with a LAMP_LIGHTS look). */
  addPieceLamps(pieces: readonly Phaser.GameObjects.Image[], movable = false): () => void {
    const added: PlacedLamp[] = []
    for (const piece of pieces) {
      for (const spot of PIECE_LIGHTS[pieceNameOf(piece)] ?? []) {
        const look = LAMP_LIGHTS[spot.kind]
        if (!look) continue
        const x = piece.x + (piece.flipX ? -spot.x : spot.x)
        const light = this.scene.lights
          .addLight(x, piece.y + spot.y, look.radius, look.colour, 0, look.z)
          .setVisible(false)
        const lamp: PlacedLamp = { look, light }
        this.lamps.add(lamp)
        added.push(lamp)
        if (movable || MOVABLE_FRAMES.has(pieceNameOf(piece))) {
          const offset = x - piece.x
          lamp.follow = () => light.setPosition(piece.x + offset, piece.y + spot.y)
          this.carried.add(lamp.follow)
        }
      }
    }
    this.last.minute = NaN
    return () => {
      for (const lamp of added) {
        if (lamp.follow) this.carried.delete(lamp.follow)
        this.lamps.delete(lamp)
        this.scene.lights.removeLight(lamp.light)
      }
    }
  }

  /** Follow moving lamps. Colour and intensity need recalculating only when the minute or sky changed. */
  update(minute: number, nightLights: number, tint: number): void {
    for (const follow of this.carried) follow()
    const { last } = this
    const wholeMinute = Math.floor(minute)
    if (last.minute === wholeMinute && last.lights === nightLights && last.tint === tint) return
    last.minute = wholeMinute
    last.lights = nightLights
    last.tint = tint
    setPieceSun(pieceSunAt(minute, nightLights))
    for (const { look, light } of this.lamps) {
      const { colour, gain } = lampThroughTint(look.colour, tint)
      light.setColor(colour)
      light.intensity = look.intensity * nightLights * gain
      // A dark lamp is left out of the shader's loop (by day there is none to run).
      light.setVisible(light.intensity > 0)
    }
  }

  private light(child: Phaser.GameObjects.GameObject): void {
    const lightable = child as Lightable
    if (lightable.texture?.key === PIECES_ATLAS_KEY) lightable.setLighting?.(true)
  }
}
