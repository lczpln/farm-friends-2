import { GROUND_TERRAIN, isBrazilNight, type Ground } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { AMBIENCE_PREFIX, SOUND } from '../constants/audio'

/**
 * The farm's sound bed: day or night music and ambience by the Brasília hour (the biome's ambience by day), and
 * footsteps by the ground under the farmer.
 */
export class FarmSoundscape {
  constructor(
    private readonly audio: GameAudio,
    private readonly ground: Ground,
    private readonly biome: string,
  ) {}

  /** Picks music and ambience for the hour at `now`. Cheap; call every refresh. */
  updateClock(now: number): void {
    const day = !isBrazilNight(now)
    this.audio.playMusic(day ? SOUND.musicDay : SOUND.musicNight)
    this.audio.playAmbience(day ? `${AMBIENCE_PREFIX}${this.biome}` : SOUND.ambienceNight)
  }

  /** One footstep's sound, by the ground under the farmer at (u, v) tiles. */
  playStep(u: number, v: number): void {
    const terrain = this.ground.terrainOf(Math.floor(u), Math.floor(v))
    this.audio.play(terrain === GROUND_TERRAIN.grass ? SOUND.stepGrass : SOUND.stepEarth)
  }

  /** Every id the farm may play, for the background loader. */
  static soundIds(biome: string): string[] {
    return [...Object.values(SOUND), `${AMBIENCE_PREFIX}${biome}`]
  }
}
