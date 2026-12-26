import type { SkyReading } from '@ff2/shared'
import type Phaser from 'phaser'
import { CLOUD_SHADOW } from '../constants/atmosphere'
import { CLOUD_LIGHT, CLOUD_SHADOWS, FOG, RAIN_DROPS, type WeatherKind } from '../constants/weather'
import type { AmbientLife } from './AmbientLife'
import { FogBands } from './FogBands'
import type { LaidGround } from './GroundLayer'
import type { GrassBends } from './GrassBends'
import { Lightning, type StormPlace } from './Lightning'
import type { Foot } from './lightningLook'
import { RainDrops } from './RainDrops'
import type { DrawnSky, RainByPlace } from './SkyWatch'
import { WeatherGround, type GroundWeather } from './WeatherGround'
import {
  clearAirOf,
  cloudDimOf,
  dropCountOf,
  firefliesOutIn,
  fogShareAt,
  frostShareAt,
  leafRateOf,
  rainBandOf,
  stormShadeOf,
  swaySpeedOf,
  weatherKindOf,
  windKmh,
  windOnScreen,
} from './weatherLook'
import { WindSway } from './WindSway'
import type { WorldLighting } from './WorldLighting'

/** A clear calm sky: what is drawn until the server says otherwise (a room with no weather says nothing). */
const CLEAR_SKY: SkyReading = {
  rainMm: 0,
  cloud: 0,
  temperature: 20,
  humidity: 0.5,
  windU: 0,
  windV: 0,
  fog: 0,
  storm: 0,
  dew: 0,
  frost: 0,
}
/** Drops come and go this many a second, so a shower builds and thins instead of switching. */
const DROPS_PER_SECOND = 60

/** What the place's world gives the weather to move. */
export interface WeatherParts {
  scene: Phaser.Scene
  sky: DrawnSky
  pieces: readonly Phaser.GameObjects.Image[]
  lighting: WorldLighting
  /** The grass that bends under feet and the air's small life, where the place has them. */
  grass?: GrassBends
  ambient?: AmbientLife
  /** The ground the rain falls on. */
  ground: LaidGround
  /** Where the view holds places under several skies (the trail): the rain of each, and what the weather leaves on their ground. */
  rainByPlace?: RainByPlace
  onGround?: GroundWeather
  /** How long a new sky takes to light the place (ms): shorter where one walks from sky to sky. */
  lightEaseMs?: number
}

/** What the weather shows now (debug API, scripted checks). */
export interface WeatherState {
  kind: WeatherKind
  drops: number
  puddles: number
  flashes: number
  cloudDim: number
  debug: boolean
}

/**
 * The server's sky drawn over a place (#304, the same on every map): clouds dim the light and drift their shadows on
 * the wind, grass and crowns sway with it, rain falls and splashes and leaves puddles, a storm flashes, fog lies low at
 * dawn, frost whitens the ground and dew glints on the plots. Looks only: the soil gets wet from the server's tick
 * (GroundLayer.sweep), never from here.
 */
export class Weather {
  private readonly rain: RainDrops
  private readonly onGround: GroundWeather
  private readonly fog: FogBands
  private readonly lightning: Lightning
  private readonly sway: WindSway
  private readonly place: StormPlace = { night: 0, people: [], indoors: false, stormAway: undefined }
  private cloudDim = 0
  private stormShare = 0
  private blowing = 0
  private drops = 0
  private kind: WeatherKind = 'limpo'
  private flashHeard: (distance: number) => void = () => undefined
  /** Whether a sky was drawn yet: the first one is already going when the farmer comes in, it does not build up. */
  private begun = false

  constructor(private readonly parts: WeatherParts) {
    const { scene } = parts
    this.rain = new RainDrops(scene, parts.ground)
    this.onGround = parts.onGround ?? new WeatherGround(scene, parts.ground, parts.pieces)
    this.fog = new FogBands(scene)
    this.lightning = new Lightning(scene, parts.ground, parts.pieces, (distance) => this.flashHeard(distance))
    this.sway = new WindSway(parts.pieces)
  }

  /** Once a frame, after the light: `now` the server's time, `minute` the Brasília minute the light shows, `people` everybody's feet. */
  update(deltaMs: number, now: number, minute: number, people: readonly Foot[]): void {
    const { sky, lighting, grass, ambient, scene, rainByPlace, lightEaseMs = CLOUD_LIGHT.easeMs } = this.parts
    const reading = sky.reading ?? CLEAR_SKY
    const morning = sky.debugMinute ?? minute
    this.kind = weatherKindOf(reading)
    // The server's sky moves once a game hour: ease the light into it instead of cutting.
    const easeStep = deltaMs / lightEaseMs
    const dim = sky.shade?.cloud ?? cloudDimOf(reading)
    const storm = sky.shade?.storm ?? stormShadeOf(reading)
    const target = dropCountOf(rainByPlace?.heaviestMm ?? reading.rainMm)
    if (!this.begun && sky.reading) {
      this.begun = true
      this.cloudDim = dim
      this.stormShare = storm
      this.drops = target
    }
    this.cloudDim = stepToward(this.cloudDim, dim, easeStep)
    this.stormShare = stepToward(this.stormShare, storm, easeStep)
    lighting.setCloud(this.cloudDim, this.stormShare)

    const kmh = windKmh(reading)
    const wind = windOnScreen(reading)
    const cloudSpeed = Math.max(
      Math.hypot(CLOUD_SHADOW.velocity.x, CLOUD_SHADOW.velocity.y),
      kmh * CLOUD_SHADOWS.pxPerKmh,
    )
    const toward = kmh === 0 ? calmDrift() : wind
    const cloud = Math.min(1, reading.cloud)
    lighting.air.setSky(
      toward.x * cloudSpeed,
      toward.y * cloudSpeed,
      CLOUD_SHADOWS.clearShare + (1 - CLOUD_SHADOWS.clearShare) * cloud,
      CLOUD_SHADOWS.clearAlpha + (CLOUD_SHADOWS.fullAlpha - CLOUD_SHADOWS.clearAlpha) * cloud,
    )
    const swaySpeed = swaySpeedOf(kmh, this.kind === 'tempestade')
    this.sway.setSpeed(swaySpeed)
    if (grass) grass.wind = swaySpeed
    this.blowing = wind.x < 0 ? -kmh : kmh
    ambient?.setWind(leafRateOf(kmh), this.blowing)

    const dropStep = (DROPS_PER_SECOND * deltaMs) / 1000
    this.drops = stepToward(this.drops, target, dropStep)
    ambient?.setFirefliesOut(firefliesOutIn(this.drops))
    const lean = kmh >= RAIN_DROPS.leanFromKmh && wind.x !== 0 ? Math.sign(wind.x) : 0
    const shareAt = rainByPlace && this.rainShareAt
    this.rain.update(deltaMs, { count: Math.round(this.drops), band: rainBandOf(reading.rainMm), lean, shareAt })

    this.onGround.update(reading, now, morning)
    const fogDrift = kmh * FOG.pxPerKmh
    const fog = fogShareAt(reading.fog, morning)
    this.fog.update(fog, wind.x * fogDrift, wind.y * fogDrift, deltaMs)
    // A frost morning's cold air dims the golden motes too (critic r2: no warm specks over the rime).
    ambient?.setClearAir(clearAirOf(Math.max(fog, frostShareAt(reading.frost, morning)), this.cloudDim))
    this.place.night = lighting.hour.lights
    this.place.people = people
    this.place.indoors = lighting.indoors
    this.place.stormAway = sky.stormAway
    this.lightning.update(scene.time.now, deltaMs, this.place)
  }

  /** The share of the drops of the heaviest rain about that fall on a point of the ground (world px). */
  private readonly rainShareAt = (x: number, y: number): number => {
    const { rainByPlace } = this.parts
    return rainByPlace ? dropCountOf(rainByPlace.mmAt(x, y)) / dropCountOf(rainByPlace.heaviestMm) : 1
  }

  /** The wind across the screen in km/h: negative blows to the left. */
  get wind(): number {
    return this.blowing
  }

  /** `heard` runs on every lightning flash with its distance, 0 overhead to 1 far (its thunder, #309). */
  onLightning(heard: (distance: number) => void): void {
    this.flashHeard = heard
  }

  /** Whether a puddle shows on cell (u, v) now (a step there splashes, #309). */
  puddleAt(u: number, v: number): boolean {
    return this.onGround.puddleAt(u, v)
  }

  /** How hard it rains and how overcast it is as drawn now, 0..1: what the painted water needs of the sky. */
  get overWater(): { rain: number; cloud: number } {
    return { rain: this.drops / RAIN_DROPS.max, cloud: this.cloudDim / CLOUD_LIGHT.storm }
  }

  state(): WeatherState {
    return {
      kind: this.kind,
      drops: this.rain.count,
      puddles: this.onGround.puddlesShown,
      flashes: this.lightning.count,
      cloudDim: this.cloudDim,
      debug: this.parts.sky.isDebug,
    }
  }
}

/** `from` moved towards `to`, by at most `step`. */
const stepToward = (from: number, to: number, step: number): number => from + Math.max(-step, Math.min(step, to - from))

/** In calm air the clouds keep the slow drift they always had (beauty pass step 3). */
function calmDrift(): { x: number; y: number } {
  const { x, y } = CLOUD_SHADOW.velocity
  const length = Math.hypot(x, y)
  return { x: x / length, y: y / length }
}
