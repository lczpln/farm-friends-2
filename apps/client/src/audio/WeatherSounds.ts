import { isNightHour, type SkyReading } from '@ff2/shared'
import type Phaser from 'phaser'
import { WEATHER_AUDIO, WEATHER_KIND, WEATHER_LOOP, WEATHER_SOUND, type WeatherLoopId } from '../constants/weather'
import type { SkyWatch } from '../world/SkyWatch'
import { windKmh } from '../world/weatherLook'
import type { GameAudio, LevelLoop } from './GameAudio'
import { mixWeatherInto, quietWeather, thunderAfterFlash, type WeatherHearing } from './weatherMix'

const MINUTES_PER_HOUR = 60
const LOOP_IDS = Object.values(WEATHER_LOOP)

/**
 * The weather heard over a place (#309): rain, the roof's drumming near the farmhouse, wind and frogs as loops that
 * ease to the sky's levels over WEATHER_AUDIO.fadeMs, the place's ambience ducking under heavy rain, and thunder a
 * while after each flash. Sounds only; the sky comes from the server (SkyWatch).
 */
export class WeatherSounds {
  private readonly loops = new Map<WeatherLoopId, LevelLoop>()
  private readonly levels = quietWeather()
  private readonly target = quietWeather()
  private readonly hearing: WeatherHearing = { rainMm: 0, windKmh: 0, night: false, sinceRainMs: undefined, roofTiles: undefined }
  private lastRainAt: number | undefined

  /** `roofTiles`: how far the farmer stands from the farmhouse (tiles), where there is one. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly audio: GameAudio,
    private readonly sky: SkyWatch,
    private readonly roofTiles?: () => number,
  ) {}

  /** Every id the weather may play, for the background loader. */
  static soundIds(): string[] {
    return [...LOOP_IDS, WEATHER_SOUND.thunderNear, WEATHER_SOUND.thunderFar]
  }

  /** Once a frame: `now` the server's time, `minute` the Brasília minute the light shows. */
  update(deltaMs: number, now: number, minute: number): void {
    const reading: SkyReading | undefined = this.sky.reading
    const hearing = this.hearing
    hearing.rainMm = reading?.rainMm ?? 0
    hearing.windKmh = reading ? windKmh(reading) : 0
    hearing.night = isNightHour(Math.floor(minute / MINUTES_PER_HOUR))
    if (hearing.rainMm >= WEATHER_KIND.rainFromMm) this.lastRainAt = now
    hearing.sinceRainMs = this.lastRainAt === undefined ? undefined : now - this.lastRainAt
    hearing.roofTiles = this.roofTiles?.()
    mixWeatherInto(this.target, hearing)

    const step = deltaMs / WEATHER_AUDIO.fadeMs
    for (const id of LOOP_IDS) {
      const level = this.levels.loops[id]
      const eased = level + Math.max(-step, Math.min(step, this.target.loops[id] - level))
      this.levels.loops[id] = eased
      this.setLoop(id, eased)
    }
    const ambience = this.levels.ambience
    this.levels.ambience = ambience + Math.max(-step, Math.min(step, this.target.ambience - ambience))
    this.audio.duckAmbience(this.levels.ambience)
  }

  /** A flash lit the sky: its thunder comes a while later, near when soon (the scene's clock drops it on shutdown). */
  thunder(): void {
    const { id, delayMs, gain } = thunderAfterFlash(Math.random())
    this.scene.time.delayedCall(delayMs, () => this.audio.play(id, undefined, gain))
  }

  /** A loop plays while it is heard and stops when it fades out; its file may still be on its way. */
  private setLoop(id: WeatherLoopId, level: number): void {
    let loop = this.loops.get(id)
    if (level <= 0) {
      if (loop) {
        loop.stop()
        this.loops.delete(id)
      }
      return
    }
    if (!loop) {
      loop = this.audio.levelLoop(id)
      if (!loop) return
      this.loops.set(id, loop)
    }
    loop.setLevel(level)
  }
}
