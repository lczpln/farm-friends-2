import { vec2, worldToTile, type Ground, type SkyReading } from '@ff2/shared'
import type Phaser from 'phaser'
import { CLOUD_SHADOW } from '../constants/atmosphere'
import { CLOUD_LIGHT, CLOUD_SHADOWS, FOG, FROST, PUDDLES, RAIN_DROPS, type WeatherKind } from '../constants/weather'
import type { AmbientLife } from './AmbientLife'
import { FogBands } from './FogBands'
import type { GrassBends } from './GrassBends'
import { Lightning, type StormPlace } from './Lightning'
import type { Foot } from './lightningLook'
import { pieceNameOf } from './pieceName'
import { RainDrops } from './RainDrops'
import type { SkyWatch } from './SkyWatch'
import { WeatherGround } from './WeatherGround'
import {
  clearAirOf,
  cloudDimOf,
  dewShareAt,
  dropCountOf,
  fogShareAt,
  frostShareAt,
  leafRateOf,
  rainBandOf,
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
  sky: SkyWatch
  pieces: readonly Phaser.GameObjects.Image[]
  lighting: WorldLighting
  grass: GrassBends
  ambient: AmbientLife
  /** The ground the rime, puddles and dew lie on. */
  ground: Ground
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
 * The server's sky drawn over a place (#304, farm and village alike): clouds dim the light and drift their shadows on
 * the wind, grass and crowns sway with it, rain falls and splashes and leaves puddles, a storm flashes, fog lies low at
 * dawn, frost whitens the ground and dew glints on the plots. Looks only: the soil gets wet from the server's tick
 * (GroundLayer.sweep), never from here.
 */
export class Weather {
  private readonly rain: RainDrops
  private readonly onGround: WeatherGround
  private readonly fog: FogBands
  private readonly lightning: Lightning
  private readonly sway: WindSway
  private readonly place: StormPlace = { night: 0, people: [], indoors: false }
  private cloudDim = 0
  private stormShare = 0
  private blowing = 0
  private drops = 0
  private lastRainAt: number | undefined
  private kind: WeatherKind = 'limpo'
  private flashHeard: (distance: number) => void = () => undefined
  /** Whether a sky was drawn yet: the first one is already going when the farmer comes in, it does not build up. */
  private begun = false

  constructor(private readonly parts: WeatherParts) {
    const { scene } = parts
    this.rain = new RainDrops(scene, parts.ground)
    this.onGround = new WeatherGround(scene, parts.ground, shadeCellsOf(parts.pieces))
    this.fog = new FogBands(scene)
    this.lightning = new Lightning(scene, parts.ground, parts.pieces, (distance) => this.flashHeard(distance))
    this.sway = new WindSway(parts.pieces)
  }

  /** Once a frame, after the light: `now` the server's time, `minute` the Brasília minute the light shows, `people` everybody's feet. */
  update(deltaMs: number, now: number, minute: number, people: readonly Foot[]): void {
    const { sky, lighting, grass, ambient, scene } = this.parts
    const reading = sky.reading ?? CLEAR_SKY
    const morning = sky.debugMinute ?? minute
    this.kind = weatherKindOf(reading)
    const storm = this.kind === 'tempestade'
    // The server's sky moves once a game hour: ease the light into it instead of cutting.
    const easeStep = deltaMs / CLOUD_LIGHT.easeMs
    const dim = cloudDimOf(reading)
    const target = dropCountOf(reading.rainMm)
    if (!this.begun && sky.reading) {
      this.begun = true
      this.cloudDim = dim
      this.stormShare = Number(storm)
      this.drops = target
    }
    this.cloudDim = stepToward(this.cloudDim, dim, easeStep)
    this.stormShare = stepToward(this.stormShare, Number(storm), easeStep)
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
    const swaySpeed = swaySpeedOf(kmh, storm)
    this.sway.setSpeed(swaySpeed)
    grass.wind = swaySpeed
    this.blowing = wind.x < 0 ? -kmh : kmh
    ambient.setWind(leafRateOf(kmh), this.blowing)

    const dropStep = (DROPS_PER_SECOND * deltaMs) / 1000
    this.drops = stepToward(this.drops, target, dropStep)
    const lean = kmh >= RAIN_DROPS.leanFromKmh && wind.x !== 0 ? Math.sign(wind.x) : 0
    this.rain.update(deltaMs, { count: Math.round(this.drops), band: rainBandOf(reading.rainMm), lean })

    if (reading.rainMm >= PUDDLES.formFromMm) this.lastRainAt = now
    const frost = frostShareAt(reading.frost, morning)
    this.onGround.update(
      {
        frost,
        dew: dewShareAt(reading.dew, morning),
        sinceRainMs: this.lastRainAt === undefined ? undefined : now - this.lastRainAt,
      },
      scene.time.now,
    )
    const fogDrift = kmh * FOG.pxPerKmh
    const fog = fogShareAt(reading.fog, morning)
    this.fog.update(fog, wind.x * fogDrift, wind.y * fogDrift, deltaMs)
    // A frost morning's cold air dims the golden motes too (critic r2: no warm specks over the rime).
    ambient.setClearAir(clearAirOf(Math.max(fog, frost), this.cloudDim))
    this.place.night = lighting.hour.lights
    this.place.people = people
    this.place.indoors = lighting.indoors
    this.lightning.update(storm, scene.time.now, deltaMs, this.place)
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

/** The cells within FROST.shadeCells of the foot of a piece that casts shade (FROST.shadeOf) (key `u,v`): its shade keeps the rime longest. */
function shadeCellsOf(pieces: readonly Phaser.GameObjects.Image[]): Set<string> {
  const cells = new Set<string>()
  const at = vec2()
  for (const piece of pieces) {
    const name = pieceNameOf(piece)
    if (!FROST.shadeOf.some((prefix) => name.startsWith(prefix))) continue
    worldToTile(piece.x, piece.y, at)
    const u = Math.floor(at.x)
    const v = Math.floor(at.y)
    for (let dv = -FROST.shadeCells; dv <= FROST.shadeCells; dv++) {
      for (let du = -FROST.shadeCells; du <= FROST.shadeCells; du++) cells.add(`${u + du},${v + dv}`)
    }
  }
  return cells
}
