import { estufaOf } from './plotSpace'
import type Phaser from 'phaser'
import { GROUND_TERRAIN, type Ground } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { PlaceSoundscape } from '../audio/PlaceSoundscape'
import { WeatherSounds } from '../audio/WeatherSounds'
import { farmSounds, SOUND } from '../constants/audio'
import { WEATHER_SOUND } from '../constants/weather'
import type { SkyWatch } from '../world/SkyWatch'
import type { Weather } from '../world/Weather'

/** What the farm's sound listens to besides the hour: the sky, what the weather left on the ground, the farmhouse. */
export interface FarmHearing {
  weather: Weather
  sky: SkyWatch
  /** How far the farmer stands from the farmhouse (tiles), for the rain on its roof. */
  roofTiles: () => number
}

/**
 * The farm's sound bed: day or night music, ambience and far calls by the Brasília hour (the biome's ambience by
 * day), the weather over it (#309), and footsteps by the ground under the farmer (a splash in a puddle).
 */
export class FarmSoundscape {
  private readonly place: PlaceSoundscape
  private readonly weatherSounds: WeatherSounds

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly audio: GameAudio,
    private readonly ground: Ground,
    biome: string,
    private readonly hearing: FarmHearing,
  ) {
    this.place = new PlaceSoundscape(scene, audio, farmSounds(biome))
    this.weatherSounds = new WeatherSounds(scene, audio, hearing.sky, hearing.roofTiles)
    hearing.weather.onLightning((distance) => this.weatherSounds.thunder(distance))
  }

  /** Picks music, ambience and calls for the Brasília minute of the day and mixes the weather. Cheap; call every frame. */
  update(deltaMs: number, now: number, minuteOfDay: number): void {
    this.place.updateHour(minuteOfDay, estufaOf(this.scene) ? SOUND.greenhouse : undefined)
    this.weatherSounds.update(deltaMs, now, minuteOfDay)
  }

  /** One footstep's sound, by the ground under the farmer at (u, v) tiles. */
  playStep(u: number, v: number): void {
    const cellU = Math.floor(u)
    const cellV = Math.floor(v)
    if (this.hearing.weather.puddleAt(cellU, cellV)) {
      this.audio.play(SOUND.stepPuddle)
      return
    }
    const terrain = this.ground.terrainOf(cellU, cellV)
    this.audio.play(terrain === GROUND_TERRAIN.grass ? SOUND.stepGrass : SOUND.stepEarth)
  }

  /** Every id the farm may play, for the background loader. */
  static soundIds(biome: string): string[] {
    return [
      ...Object.values(SOUND),
      ...PlaceSoundscape.soundIds(farmSounds(biome)),
      ...WeatherSounds.soundIds(),
      // A storm blows a tree down on the farm only (#305).
      WEATHER_SOUND.treeCracks,
      WEATHER_SOUND.trunkLands,
    ]
  }
}
