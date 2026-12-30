import { MOVABLE_FRAMES, moonAt, type Moon } from '@ff2/shared'
import { FAR_ZOOM } from '../view/worldZoom'
import Phaser from 'phaser'
import {
  CARRIED_LIGHT_LIFT,
  DAYLIGHT_KEYS,
  DAYLIGHT_NEUTRAL,
  FLICKER_STEP_MS,
  GLOW_ATLAS_KEY,
  HOUSE_LIGHTS,
  LIGHT_LOOK,
  LIGHT_MAP_DEPTH,
  LIGHT_MAP_SHARE,
  LIGHT_SHAKE_PAD,
  ROOM_MOONLIGHT,
  SKY_DITHER_KEY,
  SKY_DITHER_ROWS,
  SKY_DITHER_WIDTH,
  SKY_LIGHT_BANDS,
  LAMPS_LIT_FROM,
  NIGHT_EFFECT_OVER_MAP,
  PIECE_NIGHT_EFFECTS,
  PIECE_LIGHTS,
  type DaylightKey,
  type LightKind,
} from '../constants/lighting'
import { ATMOSPHERE_TEXTURE, BLOOM_LOOK, type BloomKind } from '../constants/atmosphere'
import { CLOUD_LIGHT, MOON_COVER_CURVE, STORM_LIGHT } from '../constants/weather'
import type { AmbientHour } from './AmbientLife'
import { Atmosphere } from './Atmosphere'
import {
  brazilMinuteOfDay,
  daylightAt,
  flickerAt,
  lightMapColour,
  mixColour,
  moonlightOf,
  skyLightAt,
  stormyColour,
  type Daylight,
  type SkyLight,
} from './daylight'
import { glowAtlas, smoothGlowAt } from './glowTexture'
import { addLightTo, type LightShare } from './lightShare'
import { lightBlendMode } from './lightBlend'
import { loopOnPiece } from './pieceEffects'
import { PieceLighting } from './PieceLighting'
import { pieceNameOf } from './pieceName'
import type { LitGround } from './worldBounds'

/** A light placed in the world: its heart (world px), pool texture and flicker phase. */
interface PlacedLight {
  x: number
  y: number
  kind: LightKind
  phase: number
  /** Lit glass and flames: an additive halo over the light map at night (beauty pass step 3). */
  bloom?: Phaser.GameObjects.Image
}

/** Bloom halos sit just over the light map, so the night never darkens them. */
const BLOOM_OVER_MAP = 1

const hasBloom = (kind: LightKind): kind is BloomKind => kind in BLOOM_LOOK

/** A light that moves with someone (the farmer's glow, a lantern in a hand): offset from their foot (world px). */
interface CarriedLight {
  target: { x: number; y: number }
  kind: LightKind
  x: number
  y: number
  phase: number
  /** Its additive halo, for kinds that have one (a lantern's glass and its pool). */
  bloom?: Phaser.GameObjects.Image
  /** Its size beside its look's, smaller with another piece close in front (LightCover); 0 = behind it, out. */
  size: number
}

/** Knows which piece stands before which (OcclusionFade); `version` changes when one of them does. */
export interface LightCover {
  readonly version: number
  clearShare(behind: Phaser.GameObjects.Image, x: number, y: number, radiusX: number, radiusY: number): number
}

/** What a place's light is held at instead of the clock's and the real moon's. */
export interface FixedHour {
  readonly minute?: number
  readonly moon?: Moon
}

/** What scripted checks read of the light (debug API). */
export interface LightingState {
  /** The colour the world is multiplied by, as #rrggbb. */
  ambient: string
  /** How much brighter the hour makes each channel, as #rrggbb (#000000 = none). */
  glow: string
  /** How strongly night lights shine, 0..1. */
  lights: number
  /** How much of a full moon's light reaches the ground, 0..1. */
  moonlight: number
  /** Lights drawn in the last frame (on screen and shining). */
  drawn: number
  /** Whether the light map is drawn at all (off at plain midday). */
  shown: boolean
}

/** Steps of the cloud and storm dims (#304), so a sky easing in redraws the light map only now and then. */
const CLOUD_DIM_STEPS = 32
const inSteps = (share: number): number => Math.round(share * CLOUD_DIM_STEPS) / CLOUD_DIM_STEPS
/** Golden ratio step: spreads flicker phases so neighbouring flames never pulse together. */
const PHASE_STEP = 0.618

/**
 * The world's runtime light: a screen-sized light map, filled with the hour's sky colour and glow and lit by warm
 * pools at night, multiplied over every world sprite (the HUD, names and bubbles sit above it). It is written at half
 * strength and doubled by its blend (lightBlend), so a lamp can make the ground brighter than it was drawn. One extra
 * draw; the map is redrawn only when the light or the view changes, and hidden at plain midday.
 */
export class WorldLighting {
  private readonly map: Phaser.GameObjects.RenderTexture
  private readonly lights: PlacedLight[] = []
  private interiorLights?: readonly object[]

  /** Effects shown only while the lamps are lit (PIECE_NIGHT_EFFECTS), such as a lamp caught in the fountain's water. */
  private readonly nightEffects: Phaser.GameObjects.Sprite[] = []
  private readonly daylight: Daylight = { colour: DAYLIGHT_NEUTRAL, lights: 0, glow: 0 }
  /** A screen scene's sky band and its own light (undefined on a map). */
  private readonly sky: LitGround['sky']
  private readonly skyLight: SkyLight = { top: DAYLIGHT_NEUTRAL, horizon: DAYLIGHT_NEUTRAL }
  private readonly glowShare: number
  /** Reused for the sky's dithered band edges (normal blend, from the top-left corner). */
  private readonly skyDitherStamp = { tint: 0xffffff, alpha: 1, originX: 0, originY: 0 }
  /** Reused for every stamp so a frame allocates nothing. */
  private readonly stamp = { tint: 0xffffff, alpha: 1, scale: 1, blendMode: Phaser.BlendModes.ADD }
  /** What the map was last drawn for; NaN forces a redraw. */
  private readonly last = {
    colour: NaN,
    lights: NaN,
    skyTop: NaN,
    skyHorizon: NaN,
    scrollX: NaN,
    scrollY: NaN,
    carried: NaN,
  }
  /** The fill of the light map and how strongly its pools shine, as last worked out (`lightAt`). */
  private readonly shining = { fill: lightMapColour(DAYLIGHT_NEUTRAL), lights: 0 }
  private drawn = 0
  /** Only a flickering pool in the last draw needs a timed redraw. */
  private flameDrawn = false
  private lastFlickerStep = -1
  /** Lights that move with someone: the farmer's glow, Danilo's lantern. */
  private readonly carried: CarriedLight[] = []
  private cover?: LightCover
  /** The cover's version the lights were last looked over for; NaN looks again. */
  private coverVersion = NaN
  private readonly atmosphere: Atmosphere
  /** The pieces lit by their normal maps: the hour's sun and the lamps. */
  private readonly pieceLighting: PieceLighting
  /** How far the hour's colour goes to the cloud grey (#304, the weather's say), 0 under a clear sky. */
  private cloudDim = 0
  /** How far a storm is over the place (STORM_LIGHT), 0 none. */
  private storm = 0
  /** The hour as the last update saw it, for the air's small life (AmbientLife). */
  readonly hour: AmbientHour = { minute: 0, lights: 0, lamps: 0, storm: 0, moonlight: 0, moonPhase: 'nova' }

  /**
   * `fixed`: a minute of the Brasília day and a moon to show instead of the clock's (debug `?hora=`, `?lua=`, or a
   * place with no sky such as the mine). `keys`: the colour ramp the minute is read on (a mine floor's single key, MINE_LIGHT).
   */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly ground: LitGround,
    private readonly fixed: FixedHour = {},
    private readonly keys: readonly DaylightKey[] = DAYLIGHT_KEYS,
  ) {
    const { width, height } = scene.scale
    this.map = scene.add
      .renderTexture(0, 0, width, height)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(LIGHT_MAP_DEPTH)
      .setBlendMode(lightBlendMode(scene))
      .setVisible(false)
    glowAtlas(scene, GLOW_ATLAS_KEY, LIGHT_LOOK)
    glowAtlas(scene, ATMOSPHERE_TEXTURE.bloom, BLOOM_LOOK)
    this.atmosphere = new Atmosphere(scene, ground.bounds, ground.shadowTop)
    this.sky = ground.sky
    this.glowShare = ground.glowShare ?? 1
    this.sizeLightMap(width, height)
    this.pieceLighting = new PieceLighting(scene)
    const onResize = (size: Phaser.Structs.Size) => {
      this.sizeLightMap(size.width, size.height)
    }
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, onResize))
  }

  /** Keep the hour but replace the yard's lamps and atmosphere with the active interior's windows. */
  setInterior(lamps?: readonly object[]): void {
    this.interiorLights = lamps
    this.last.colour = NaN
  }

  /** Whether the light shown is a room's. */
  get indoors(): boolean {
    return this.interiorLights !== undefined
  }

  private inArea(light: PlacedLight | CarriedLight): boolean {
    if ('size' in light && light.size === 0) return false
    return !this.interiorLights || this.interiorLights.includes(light) || light.kind === 'carried'
  }

  /** Adds the lights of every piece that carries some (PIECE_LIGHTS), at the piece's foot, its lamps and night effects. */
  addPieceLights(pieces: readonly Phaser.GameObjects.Image[]): void {
    this.pieceLighting.addPieceLamps(pieces)
    for (const piece of pieces) {
      const night = PIECE_NIGHT_EFFECTS[pieceNameOf(piece)]
      const sprite = night ? loopOnPiece(this.scene, piece, night) : undefined
      // Over the light map: a lamp's own glint is light, not something the night darkens.
      if (sprite) this.nightEffects.push(sprite.setVisible(false).setDepth(LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP))
      const lights = PIECE_LIGHTS[pieceNameOf(piece)] ?? []
      if (lights.length && MOVABLE_FRAMES.has(pieceNameOf(piece))) {
        this.carryLights(
          piece,
          lights.map((spot) => ({ ...spot, x: piece.flipX ? -spot.x : spot.x })),
        )
        continue
      }
      for (const light of lights) {
        const offsetX = piece.flipX ? -light.x : light.x
        this.addLight(piece.x + offsetX, piece.y + light.y, light.kind)
      }
    }
  }

  /** Adds a light; the returned handle takes it away again (`removeLight`). */
  addLight(x: number, y: number, asked: LightKind): object {
    const kind = this.kindOnGround(asked, x, y)
    const bloom = this.addBloom(x, y, kind)
    const light = { x, y, kind, phase: (this.lights.length * PHASE_STEP) % 1, bloom }
    this.lights.push(light)
    this.last.colour = NaN
    return light
  }

  /** A lamp's circle on grass is a weaker one (critic: it turned lime). */
  private kindOnGround(kind: LightKind, x: number, y: number): LightKind {
    return kind === 'lampGround' && this.ground.grassAt?.(x, y) ? 'lampGrass' : kind
  }

  /** Puts out a light `addLight` made (a lit piece that changed, such as the passage rock breaking, #183). */
  removeLight(handle: object): void {
    const index = this.lights.findIndex((light) => light === handle)
    if (index < 0) return
    const [light] = this.lights.splice(index, 1)
    light!.bloom?.destroy()
    // The map is redrawn on the next update.
    this.last.colour = NaN
  }

  /** A kind's additive halo over the light map, hidden until the night's lights show it; none for other kinds. */
  private addBloom(x: number, y: number, kind: LightKind): Phaser.GameObjects.Image | undefined {
    if (!hasBloom(kind)) return undefined
    return this.scene.add
      .image(x, y, ATMOSPHERE_TEXTURE.bloom, kind)
      .setDepth(LIGHT_MAP_DEPTH + BLOOM_OVER_MAP)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(BLOOM_LOOK[kind].colour)
      .setVisible(false)
  }

  /** The farmer's own small light, following them (on the foot). */
  carry(target: { x: number; y: number }): void {
    this.carryLights(target, [{ kind: 'carried', x: 0, y: -CARRIED_LIGHT_LIFT }])
  }

  /** Lights that follow someone's foot at these offsets (world px); the returned call puts them out. */
  carryLights(
    target: { x: number; y: number },
    lights: readonly { kind: LightKind; x: number; y: number }[],
  ): () => void {
    const added: CarriedLight[] = lights.map((light, i) => ({
      target,
      ...light,
      kind: this.kindOnGround(light.kind, target.x + light.x, target.y + light.y),
      phase: ((this.lights.length + i) * PHASE_STEP) % 1,
      bloom: this.addBloom(target.x + light.x, target.y + light.y, light.kind),
      size: 1,
    }))
    this.carried.push(...added)
    this.coverVersion = NaN
    this.last.carried = NaN
    return () => {
      for (const light of added) {
        this.carried.splice(this.carried.indexOf(light), 1)
        light.bloom?.destroy()
      }
      this.last.carried = NaN
    }
  }

  /** A placed bonfire lights both the ground and nearby pieces for the same lifetime. */
  carryBonfire(image: Phaser.GameObjects.Image): () => void {
    const pools = this.carryLights(image, PIECE_LIGHTS.fogueira!)
    const lamps = this.pieceLighting.addPieceLamps([image], true)
    return () => {
      pools()
      lamps()
    }
  }

  /** Keeps the houses' light off the pieces that stand before them, from now on. */
  coverWith(cover: LightCover): void {
    this.cover = cover
    this.coverVersion = NaN
  }

  /** Looks again at the house lights behind another piece, only when a light or a piece changed. */
  private fitHouseLights(): void {
    if (!this.cover || this.cover.version === this.coverVersion) return
    this.coverVersion = this.cover.version
    for (const light of this.carried) {
      const place = HOUSE_LIGHTS[light.kind]
      if (!place) continue
      const piece = light.target as Phaser.GameObjects.Image
      // A light on the ground asks for its middle only.
      const { radiusX, radiusY } = place === 'glass' ? LIGHT_LOOK[light.kind] : { radiusX: 0, radiusY: 0 }
      light.size = this.cover.clearShare(piece, piece.x + light.x, piece.y + light.y, radiusX, radiusY)
      light.bloom?.setScale(light.size)
    }
    this.last.carried = NaN
  }

  /** The clouds over the place (#304): 0 a clear sky, up to 1 all the way to CLOUD_LIGHT.colour; `storm` 0..1 (STORM_LIGHT). */
  setCloud(dim: number, storm = 0): void {
    this.cloudDim = dim
    this.storm = storm
  }

  /** The air over the map: the weather drifts and thins its cloud shadows (#304). */
  get air(): Atmosphere {
    return this.atmosphere
  }

  /** Reserve the widest lookout view once per visit, avoiding a texture resize on every zoom frame. */
  private overscan = 1
  private effectZoom = 1
  coverView(zoom: number) {
    this.effectZoom = zoom
    this.fitZoom()
  }

  private fitZoom() {
    const zoom = this.effectZoom < 1 ? this.effectZoom : this.scene.cameras.main.zoom < 1 ? FAR_ZOOM : 1
    if (this.overscan === zoom) return
    this.overscan = zoom
    const { width, height } = this.scene.scale
    this.sizeLightMap(width, height)
  }
  private sizeLightMap(width: number, height: number) {
    // A screen scene's sky bands are laid from the map's top, and its camera never shakes.
    const shake = this.sky ? 0 : LIGHT_SHAKE_PAD
    const padX = Math.ceil((width * (1 / this.overscan - 1)) / 2) + shake
    const padY = Math.ceil((height * (1 / this.overscan - 1)) / 2) + shake
    this.map.resize(width + padX * 2, height + padY * 2)
    this.map.setPosition(-padX, -padY)
    this.last.colour = NaN
  }

  /** Once a frame, after the camera moved: the hour's light at `now` (server time), redrawn only if it changed. */
  update(now: number): void {
    this.fitZoom()
    const minute = this.fixed.minute ?? brazilMinuteOfDay(now)
    const moon = this.fixed.moon ?? moonAt(now)
    // At night the clouds hide the moon, so they darken it as they grey the day.
    const cover = inSteps((this.cloudDim / CLOUD_LIGHT.storm) ** MOON_COVER_CURVE)
    const moonlight = this.interiorLights ? ROOM_MOONLIGHT : moonlightOf(moon.lit, cover)
    const daylight = daylightAt(minute, this.keys, this.daylight, moonlight)
    const night = daylight.lights
    // Clouds dim the hour's colour toward a cool grey and hide the low sun's glow (#304); in steps of 1/32, so an
    // easing sky redraws the map a few times, not every frame. The grey fades out with the lamps coming up:
    // over the dark it would only wash out the lanterns' pools (critic r1), and at night the clouds hide the moon instead.
    const dim = inSteps(this.cloudDim * (1 - night))
    const storm = inSteps(this.storm)
    const clouded = dim === 0 ? daylight.colour : mixColour(daylight.colour, CLOUD_LIGHT.colour, dim)
    const colour = stormyColour(clouded, STORM_LIGHT.colour, storm)
    // Windows and lamps are lit in a storm too, long before the night.
    const lights = Math.max(night, STORM_LIGHT.lamps * storm)
    // The hour glows outdoors only; a room is lit by its lamps.
    const glow = this.interiorLights ? 0 : mixColour(0, daylight.glow, (1 - dim) * this.glowShare)
    if (this.sky) skyLightAt(minute, undefined, this.skyLight)
    this.hour.minute = minute
    this.hour.lights = night
    this.hour.lamps = lights
    this.hour.storm = storm
    this.hour.moonlight = moonlight
    this.hour.moonPhase = moon.phase
    this.pieceLighting.update(minute, lights, colour)
    for (const sprite of this.nightEffects) sprite.setVisible(!this.interiorLights && lights >= LAMPS_LIT_FROM)
    this.atmosphere.update(night, !!this.interiorLights)
    this.fitHouseLights()
    this.updateBloom(lights)
    const plainSky = this.skyLight.top === DAYLIGHT_NEUTRAL && this.skyLight.horizon === DAYLIGHT_NEUTRAL
    const plainDay = colour === DAYLIGHT_NEUTRAL && glow === 0 && lights === 0 && plainSky
    this.map.setVisible(!plainDay)
    const fill = stormyColour(lightMapColour(clouded, glow), lightMapColour(STORM_LIGHT.colour), storm)
    this.shining.fill = fill
    this.shining.lights = lights
    if (plainDay) {
      this.drawn = 0
      this.flameDrawn = false
      return
    }
    const camera = this.scene.cameras.main
    // Flames step on a slow beat; between steps (and with no flame on screen) the map is redrawn only when the
    // light or the view changed.
    const flickerStep = Math.floor(this.scene.time.now / FLICKER_STEP_MS)
    const flickers = lights > 0 && this.flameDrawn && flickerStep !== this.lastFlickerStep
    if (!this.changed(fill, lights, camera) && !flickers) return
    this.lastFlickerStep = flickerStep
    this.redraw(fill, lights, camera, flickerStep * FLICKER_STEP_MS)
  }

  /**
   * The light falling on a world point, channel by channel (1 = the art's own brightness), without the pools' bands or
   * the flames' flicker: for what is drawn over the light map and takes the light its own way (the mine's bats).
   */
  lightAt(x: number, y: number, out: LightShare): LightShare {
    out.r = out.g = out.b = 0
    addLightTo(out, this.shining.fill, 1 / LIGHT_MAP_SHARE)
    if (this.shining.lights === 0) return out
    this.addPoolsAt(this.lights, x, y, out)
    this.addPoolsAt(this.carried, x, y, out)
    return out
  }

  private addPoolsAt(sources: readonly (PlacedLight | CarriedLight)[], x: number, y: number, out: LightShare): void {
    for (const light of sources) {
      if (!this.inArea(light)) continue
      const look = LIGHT_LOOK[light.kind]
      const target = 'target' in light ? light.target : undefined
      const size = 'size' in light ? light.size : 1
      const dx = x - light.x - (target?.x ?? 0)
      const dy = y - light.y - (target?.y ?? 0)
      const glow = smoothGlowAt(dx, dy, look.radiusX * size, look.radiusY * size)
      if (glow > 0) addLightTo(out, look.colour, glow * look.strength * this.shining.lights)
    }
  }

  /** Halos on lit glass and flames, as strong as the night's lights (and a flame's flicker) at each frame. */
  private updateBloom(lights: number): void {
    // Step with the light map's flames, so a halo and its pool waver together.
    const timeMs = Math.floor(this.scene.time.now / FLICKER_STEP_MS) * FLICKER_STEP_MS
    this.updateHalos(this.lights, lights, timeMs)
    this.updateHalos(this.carried, lights, timeMs)
  }

  private updateHalos(sources: readonly (PlacedLight | CarriedLight)[], lights: number, timeMs: number): void {
    for (let i = 0; i < sources.length; i++) {
      const light = sources[i]!
      if (!light.bloom) continue
      light.bloom.setVisible(lights > 0 && this.inArea(light))
      if (lights === 0 || !hasBloom(light.kind)) continue
      if ('target' in light) light.bloom.setPosition(light.target.x + light.x, light.target.y + light.y)
      const look = BLOOM_LOOK[light.kind]
      light.bloom.setAlpha(look.strength * lights * flickerAt(timeMs, look.flicker, light.phase, look.flickerSpeed))
    }
  }

  /** Whether the map needs drawing again; without lights it is one flat colour and the view does not matter. */
  private changed(colour: number, lights: number, camera: Phaser.Cameras.Scene2D.Camera): boolean {
    const { last } = this
    // A pan only matters while a light is (or was) on screen: otherwise the map stays one flat colour.
    const moved =
      lights > 0 &&
      (last.scrollX !== camera.scrollX || last.scrollY !== camera.scrollY) &&
      (this.drawn > 0 || this.anyLightInView(camera))
    // One number that changes when any carried light moves (a sum of positions, weighted so moves never cancel).
    let carriedAt = 0
    for (let i = 0; i < this.carried.length; i++) {
      const { target } = this.carried[i]!
      carriedAt += (i + 1) * (target.x * 7919 + target.y)
    }
    const carried = lights > 0 && last.carried !== carriedAt
    const { top, horizon } = this.skyLight
    const sameSky = last.skyTop === top && last.skyHorizon === horizon
    if (!moved && !carried && sameSky && last.colour === colour && last.lights === lights) return false
    last.skyTop = top
    last.skyHorizon = horizon
    last.colour = colour
    last.lights = lights
    last.scrollX = camera.scrollX
    last.scrollY = camera.scrollY
    last.carried = carriedAt
    return true
  }

  private redraw(colour: number, strength: number, camera: Phaser.Cameras.Scene2D.Camera, timeMs: number): void {
    const { map } = this
    map.fill(colour, 1)
    this.fillSky()
    this.drawn = 0
    this.flameDrawn = false
    if (strength > 0) {
      const left = camera.scrollX + map.x
      const top = camera.scrollY + map.y
      this.drawPools(this.lights, left, top, strength, timeMs)
      this.drawPools(this.carried, left, top, strength, timeMs)
    }
    map.render()
  }

  private drawPools(
    sources: readonly (PlacedLight | CarriedLight)[],
    left: number,
    top: number,
    strength: number,
    timeMs: number,
  ): void {
    const { map, stamp } = this
    for (const light of sources) {
      if (!this.project(light, left, top)) continue
      const look = LIGHT_LOOK[light.kind]
      stamp.tint = look.colour
      const shine = strength * flickerAt(timeMs, look.flicker, light.phase, look.flickerSpeed)
      stamp.alpha = look.strength * shine * LIGHT_MAP_SHARE
      stamp.scale = 'size' in light ? light.size : 1
      map.stamp(GLOW_ATLAS_KEY, light.kind, this.pool.x, this.pool.y, stamp)
      this.drawn++
      if (look.flicker > 0) this.flameDrawn = true
    }
  }

  /** A screen scene's sky band in its own light: hard steps from the horizon colour at the bottom to the top colour. */
  private fillSky(): void {
    if (!this.sky) return
    const { top, bottom } = this.sky
    const step = (bottom - top) / SKY_LIGHT_BANDS
    for (let band = 0; band < SKY_LIGHT_BANDS; band++) {
      const y = Math.round(top + band * step)
      const share = band / Math.max(1, SKY_LIGHT_BANDS - 1)
      const colour = lightMapColour(mixColour(this.skyLight.top, this.skyLight.horizon, share))
      this.map.fill(colour, 1, 0, y, this.map.width, Math.round(top + (band + 1) * step) - y)
      // The band's top edge in a checker of its own colour over the band above (critic r2: hard edges read as
      // stripes from afar).
      if (band > 0) {
        this.skyDitherStamp.tint = colour
        this.map.stamp(skyDitherTexture(this.scene), undefined, 0, y - SKY_DITHER_ROWS, this.skyDitherStamp)
      }
    }
  }

  /** Reuse the same projected centre for pan visibility checks and stamping, including movable buildings. */
  private readonly pool = { x: 0, y: 0 }

  private project(light: PlacedLight | CarriedLight, left: number, top: number): boolean {
    if (!this.inArea(light)) return false
    const target = 'target' in light ? light.target : undefined
    const x = Math.round((target?.x ?? 0) + light.x - left)
    const y = Math.round((target?.y ?? 0) + light.y - top)
    this.pool.x = x
    this.pool.y = y
    const look = LIGHT_LOOK[light.kind]
    const { map } = this
    return x > -look.radiusX && y > -look.radiusY && x < map.width + look.radiusX && y < map.height + look.radiusY
  }

  private anyLightInView(camera: Phaser.Cameras.Scene2D.Camera): boolean {
    const left = camera.scrollX + this.map.x
    const top = camera.scrollY + this.map.y
    for (const light of this.lights) if (this.project(light, left, top)) return true
    for (const light of this.carried) if (this.project(light, left, top)) return true
    return false
  }

  /** What the light looks like now (debug API, scripted checks). */
  state(): LightingState {
    return {
      ambient: `#${this.daylight.colour.toString(16).padStart(6, '0')}`,
      glow: `#${this.daylight.glow.toString(16).padStart(6, '0')}`,
      lights: this.daylight.lights,
      moonlight: this.hour.moonlight,
      drawn: this.drawn,
      shown: this.map.visible,
    }
  }
}

/** A white checker strip, SKY_DITHER_ROWS tall and wide enough for any screen, made once per game. */
function skyDitherTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(SKY_DITHER_KEY)) return SKY_DITHER_KEY
  const texture = scene.textures.createCanvas(SKY_DITHER_KEY, SKY_DITHER_WIDTH, SKY_DITHER_ROWS)
  const context = texture?.getContext()
  if (!texture || !context) return SKY_DITHER_KEY
  context.fillStyle = '#ffffff'
  for (let y = 0; y < SKY_DITHER_ROWS; y++) {
    for (let x = y % 2; x < SKY_DITHER_WIDTH; x += 2) context.fillRect(x, y, 1, 1)
  }
  texture.refresh()
  return SKY_DITHER_KEY
}
