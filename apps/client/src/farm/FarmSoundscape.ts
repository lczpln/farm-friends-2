import type Phaser from 'phaser'
import { GROUND_TERRAIN, type Ground } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { PlaceSoundscape } from '../audio/PlaceSoundscape'
import { farmSounds, SOUND } from '../constants/audio'

/**
 * The farm's sound bed: day or night music, ambience and far calls by the Brasília hour (the biome's ambience by
 * day), and footsteps by the ground under the farmer.
 */
export class FarmSoundscape {
  private readonly place: PlaceSoundscape

  constructor(
    scene: Phaser.Scene,
    private readonly audio: GameAudio,
    private readonly ground: Ground,
    biome: string,
  ) {
    this.place = new PlaceSoundscape(scene, audio, farmSounds(biome))
  }

  /** Picks music, ambience and calls for the Brasília minute of the day. Cheap; call every frame. */
  updateHour(minuteOfDay: number): void {
    this.place.updateHour(minuteOfDay)
  }

  /** One footstep's sound, by the ground under the farmer at (u, v) tiles. */
  playStep(u: number, v: number): void {
    const terrain = this.ground.terrainOf(Math.floor(u), Math.floor(v))
    this.audio.play(terrain === GROUND_TERRAIN.grass ? SOUND.stepGrass : SOUND.stepEarth)
  }

  /** Every id the farm may play, for the background loader. */
  static soundIds(biome: string): string[] {
    return [...Object.values(SOUND), ...PlaceSoundscape.soundIds(farmSounds(biome))]
  }
}
