import type Phaser from 'phaser'
import { PIECE_LIGHTS, type LightKind } from '../../constants/lighting'
import { WATER_LAMP, WATER_LAMP_LIGHT, WATER_LAMP_LIGHT_OF, WATER_MIRROR } from '../../constants/water'
import { pieceNameOf } from '../pieceName'
import type { WorldLighting } from '../WorldLighting'
import { isWaterAt, type WaterMap } from './waterMap'

/** A flame mirrored in the water (world px). */
export interface MirroredLamp {
  x: number
  y: number
  colour: number
}

const FLAMES: ReadonlySet<LightKind> = new Set(WATER_LAMP.kinds)

/** The flames whose light falls on the water, mirrored under the lamps that carry them. */
export function mirroredLamps(pieces: readonly Phaser.GameObjects.Image[], water: WaterMap): MirroredLamp[] {
  return pieces.flatMap((piece) =>
    (PIECE_LIGHTS[pieceNameOf(piece)] ?? [])
      .filter(({ kind }) => FLAMES.has(kind))
      .map((light) => ({
        x: Math.round(piece.x + (piece.flipX ? -light.x : light.x)),
        y: Math.round(piece.y - light.y + WATER_MIRROR.bankDropPx * 2),
        colour: WATER_LAMP_LIGHT_OF[pieceNameOf(piece)] ?? WATER_LAMP_LIGHT,
      }))
      .filter(({ x, y }) => WATER_LAMP.probesPx.some((below) => isWaterAt(water, x, y + below))),
  )
}

/** Lights the water where each lamp is mirrored: the night would darken the painted flame with everything else. */
export class WaterLamps {
  lamps: readonly MirroredLamp[] = []
  private lights: object[] = []

  constructor(private readonly lighting: WorldLighting) {}

  update(lamps: readonly MirroredLamp[]): void {
    const same = lamps.length === this.lamps.length && lamps.every(({ x, y }, i) => isAt(this.lamps[i]!, x, y))
    if (same) return
    for (const light of this.lights) this.lighting.removeLight(light)
    this.lamps = lamps
    this.lights = lamps.flatMap(({ x, y }) => [
      this.lighting.addLight(x, y, 'lantern'),
      this.lighting.addLight(x, y + WATER_LAMP.poolBelowPx, 'lanternGround'),
    ])
  }
}

const isAt = (lamp: MirroredLamp, x: number, y: number): boolean => lamp.x === x && lamp.y === y
