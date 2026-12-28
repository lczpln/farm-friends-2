import type Phaser from 'phaser'
import { isNightHour } from '@ff2/shared'
import { AREA_MUSIC, type AmbientCallSet, type PlaceSoundLook, type PlaceSounds } from '../constants/audio'
import type { GameAudio } from './GameAudio'
import { nextCallGapMs, pickCall } from './ambientCalls'

const MINUTES_PER_HOUR = 60

export function isNightMinute(minuteOfDay: number): boolean {
  return isNightHour(Math.floor(minuteOfDay / MINUTES_PER_HOUR))
}

/** A place with its own ambience (the Morro even has a separate dusk bed). */
export function musicAt(music: { day: string; night: string }, minuteOfDay: number): string {
  return isNightMinute(minuteOfDay) ? music.night : music.day
}

/** A place's sound for a Brasília minute of the day (0..1439): its night look from dusk to dawn. */
export function soundLookAt(sounds: PlaceSounds, minuteOfDay: number): PlaceSoundLook {
  return isNightMinute(minuteOfDay) ? sounds.night : sounds.day
}

/**
 * A place's sound bed by the hour: day or night music and ambience, and far calls (birds, owl, frogs, a far dog)
 * now and then on top, at random, so no call comes back on a loop's beat.
 */
export class PlaceSoundscape {
  private look: PlaceSoundLook | undefined
  private ambience?: string
  private nextCall: Phaser.Time.TimerEvent | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly audio: GameAudio,
    private readonly sounds: PlaceSounds,
  ) {}

  /** Follows the hour (the light's minute, so `?hora=` in debug builds sets the sound too). Cheap; call every frame. */
  updateHour(minuteOfDay: number, interior?: string): void {
    const look = soundLookAt(this.sounds, minuteOfDay)
    const ambience = interior ?? look.ambience
    if (look === this.look && ambience === this.ambience) return
    if (look.music && look.music !== this.look?.music) this.audio.playMusic(look.music)
    if (ambience !== this.ambience) this.audio.playAmbience(ambience)
    this.look = look
    this.ambience = ambience
    // Distant outdoor calls stay outside. The farm music still follows the hour behind glass.
    if (interior) {
      this.nextCall?.remove()
      this.nextCall = undefined
    } else this.scheduleCall(look.calls)
  }

  /** Initial sounds. Area music is requested separately, only for the current hour. */
  static soundIds(sounds: PlaceSounds): string[] {
    const ids: string[] = []
    for (const look of [sounds.day, sounds.night]) {
      if (look.music && !AREA_MUSIC.has(look.music)) ids.push(look.music)
      ids.push(look.ambience, ...look.calls.ids)
    }
    return ids
  }

  /** The scene's clock drops the pending call when the scene shuts down. */
  private scheduleCall(calls: AmbientCallSet): void {
    this.nextCall?.remove()
    this.nextCall = this.scene.time.delayedCall(nextCallGapMs(calls, Math.random()), () => {
      this.audio.play(pickCall(calls, Math.random()))
      this.scheduleCall(calls)
    })
  }
}
