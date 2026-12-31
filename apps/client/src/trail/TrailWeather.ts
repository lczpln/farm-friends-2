import { trailStretchesOf, vec2, worldToTile, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { WeatherSounds } from '../audio/WeatherSounds'
import { TRAIL_SKY } from '../constants/trail'
import type { Foot } from '../world/lightningLook'
import { viewOf } from '../world/viewWindow'
import { Weather, type WeatherState } from '../world/Weather'
import type { WorldLighting } from '../world/WorldLighting'
import type { LaidGround } from '../world/GroundLayer'
import { TrailGround } from './TrailGround'
import { TrailRain } from './TrailRain'
import type { TrailSkies } from './TrailSkies'
import { TrailSky } from './TrailSky'

/** What the trail's world gives its weather to move. */
export interface TrailWeatherParts {
  scene: Phaser.Scene
  map: GameMap
  ground: LaidGround
  pieces: readonly Phaser.GameObjects.Image[]
  lighting: WorldLighting
  audio: GameAudio
  skies: TrailSkies
}

/**
 * The whole weather on the trail (Lucas 2026-12-24), changing with the stretch one is in: the farmer hears the sky over
 * their head, and the screen shows the sky over what it looks at, the same place unless the view was dragged away. Rain,
 * puddles and rime are each where their stretch is, so the next stretch's rain is seen falling ahead.
 */
export class TrailWeather {
  /** The sky over the farmer: the clock's icon, and what is heard. */
  readonly sky: TrailSky
  /** The sky over what the screen looks at. */
  readonly seen: TrailSky
  private readonly weather: Weather
  private readonly sounds: WeatherSounds
  private readonly middle = vec2()

  constructor(private readonly parts: TrailWeatherParts) {
    const { scene, map, ground, pieces, lighting, audio, skies } = parts
    const stretches = trailStretchesOf(map)
    this.sky = new TrailSky(skies, stretches)
    this.seen = new TrailSky(skies, stretches)
    this.weather = new Weather({
      scene,
      sky: this.seen,
      pieces,
      lighting,
      ground,
      rainByPlace: new TrailRain(skies, stretches, map.widthTiles),
      onGround: new TrailGround(scene, ground, pieces, skies, stretches),
      lightEaseMs: TRAIL_SKY.lightEaseMs,
    })
    this.sounds = new WeatherSounds(scene, audio, this.sky)
    this.weather.onLightning((distance) => this.sounds.thunder(distance))
  }

  /** Once a frame, after the camera moved: how far along the trail the farmer is (tiles), the server's time and everybody's feet. */
  update(deltaMs: number, farmerU: number, now: number, people: readonly Foot[]): void {
    const { scene, lighting } = this.parts
    const { minute } = lighting.hour
    const { x, y, width, height } = viewOf(scene.cameras.main)
    this.sky.follow(farmerU)
    this.seen.follow(worldToTile(x + width / 2, y + height / 2, this.middle).x)
    this.weather.update(deltaMs, now, minute, people)
    this.sounds.update(deltaMs, now, minute)
  }

  /** Whether a puddle shows on a cell of the lane now. */
  puddleAt(u: number, v: number): boolean {
    return this.weather.puddleAt(u, v)
  }

  state(): WeatherState {
    return this.weather.state()
  }
}
