import { brazilClock, GROUND_TERRAIN, type BrazilClock, type Ground } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { AMBIENCE_PREFIX, DAY_START_HOUR, NIGHT_START_HOUR, SOUND, STEP_INTERVAL_MS } from '../constants/audio'

/**
 * The farm's sound bed: day or night music and ambience by the Brasília hour (the biome's ambience by day), and
 * footsteps by the ground under the farmer.
 */
export class FarmSoundscape {
  private stepLeftMs = 0
  private readonly clock: BrazilClock = { day: 0, hour: 0, minute: 0 }

  constructor(
    private readonly audio: GameAudio,
    private readonly ground: Ground,
    private readonly biome: string,
  ) {}

  /** Picks music and ambience for the hour at `now`. Cheap; call every refresh. */
  updateClock(now: number): void {
    const { hour } = brazilClock(now, this.clock)
    const day = hour >= DAY_START_HOUR && hour < NIGHT_START_HOUR
    this.audio.playMusic(day ? SOUND.musicDay : SOUND.musicNight)
    this.audio.playAmbience(day ? `${AMBIENCE_PREFIX}${this.biome}` : SOUND.ambienceNight)
  }

  /** A footstep every STEP_INTERVAL_MS while the farmer moves. */
  updateSteps(deltaMs: number, moving: boolean, u: number, v: number): void {
    if (!moving) {
      this.stepLeftMs = 0
      return
    }
    this.stepLeftMs -= deltaMs
    if (this.stepLeftMs > 0) return
    this.stepLeftMs = STEP_INTERVAL_MS
    const terrain = this.ground.terrainOf(Math.floor(u), Math.floor(v))
    this.audio.play(terrain === GROUND_TERRAIN.grass ? SOUND.stepGrass : SOUND.stepEarth)
  }

  /** Every id the farm may play, for the background loader. */
  static soundIds(biome: string): string[] {
    return [...Object.values(SOUND), `${AMBIENCE_PREFIX}${biome}`]
  }
}
