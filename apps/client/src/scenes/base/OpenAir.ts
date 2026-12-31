import type { Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import { WeatherSounds } from '../../audio/WeatherSounds'
import type { WaterKind } from '../../constants/water'
import type { AmbientLife } from '../../world/AmbientLife'
import type { GrassBends } from '../../world/GrassBends'
import type { GroundLayer } from '../../world/GroundLayer'
import type { DrawnSky } from '../../world/SkyWatch'
import { Weather, type WeatherState } from '../../world/Weather'
import type { FountainWater } from '../../world/water/FountainWater'
import { PaintedWater } from '../../world/water/PaintedWater'
import type { WaterMap } from '../../world/water/waterMap'
import type { WaterFloat, WaterRing } from '../../world/water/waterRings'
import type { WorldLighting } from '../../world/WorldLighting'

/** The air over a map: its weather, its water and its small life. Underground and in a room there is none. */
export interface MapAir {
  /** Once a frame before the light. `feet`: everybody's, in world px. */
  beforeLight(deltaMs: number, now: number, minute: number, feet: readonly Vec2[]): void
  /** Once a frame after the light; `rings` move the water beside the usual ones. */
  afterLight(deltaMs: number, now: number, rings?: readonly WaterRing[]): void
  /** Whether a puddle shows on a cell now. */
  puddleAt(u: number, v: number): boolean
  state?(): WeatherState
}

/** How a map's water is painted, where not as a plain stream. */
export interface WaterLook {
  kind?: WaterKind
  extend?: (map: WaterMap) => WaterMap
}

export interface OpenAirParts {
  scene: Phaser.Scene
  sky: DrawnSky
  audio: GameAudio
  lighting: WorldLighting
  pieces: readonly Phaser.GameObjects.Image[]
  groundLayer: GroundLayer
  /** The float on the water nearest to matter now. */
  float: () => WaterFloat | undefined
  water?: WaterLook
  /** The water of the place's fountain. */
  fountain?: FountainWater
  /** How far the farmer stands from the farmhouse (tiles), for the rain on its roof. */
  roofTiles?: () => number
  /** Butterflies, fireflies, leaves, where the place has them. */
  ambient?: AmbientLife
  /** The grass that bends under everybody's feet, where the place has it. */
  grass?: GrassBends
}

/** The air of a map under one sky for everybody: the same weather, seen and heard, wherever one is. */
export class OpenAir implements MapAir {
  readonly water: PaintedWater | undefined
  private readonly weather: Weather
  private readonly sounds: WeatherSounds

  constructor(private readonly parts: OpenAirParts) {
    const { scene, sky, audio, lighting, pieces, groundLayer, ambient, water, float, roofTiles } = parts
    this.weather = new Weather({
      scene,
      sky,
      pieces,
      lighting,
      ground: groundLayer,
      ...(ambient && { ambient }),
    })
    this.water = PaintedWater.over(scene, groundLayer, lighting, float, water?.kind, water?.extend)
    this.sounds = new WeatherSounds(scene, audio, sky, roofTiles)
    this.weather.onLightning((distance) => this.sounds.thunder(distance))
    audio.load(WeatherSounds.soundIds())
  }

  beforeLight(deltaMs: number, now: number, minute: number, feet: readonly Vec2[]): void {
    this.parts.grass?.update(feet)
    this.weather.update(deltaMs, now, minute, feet)
  }

  afterLight(deltaMs: number, now: number, rings?: readonly WaterRing[]): void {
    const { hour } = this.parts.lighting
    const sky = { ...hour, ...this.weather.overWater }
    this.water?.update(deltaMs, sky, rings)
    this.parts.fountain?.update(deltaMs, sky)
    this.parts.ambient?.update(hour, deltaMs)
    this.sounds.update(deltaMs, now, hour.minute)
  }

  puddleAt(u: number, v: number): boolean {
    return this.weather.puddleAt(u, v)
  }

  state(): WeatherState {
    return this.weather.state()
  }
}
