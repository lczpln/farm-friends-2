import Phaser from 'phaser'
import { LIGHT_SHAKE_PAD } from '../../constants/lighting'
import {
  FLOAT_CALM_PX,
  WATER_LAMP,
  WATER_LITTER,
  WATER_PICTURE,
  WATER_RINGS,
  type WaterKind,
} from '../../constants/water'
import { graphics } from '../../graphics/Graphics'
import type { FilledBlocks } from '../filledBlocks'
import { holds, sharedArea, viewOf } from '../viewWindow'
import { MirroredPeople } from './MirroredPeople'
import type { Area } from './mirrorPieces'
import { pictureWindow, waterInView } from './pictureWindow'
import type { MirroredLamp } from './WaterLamps'
import type { AfloatLitter } from './WaterLitter'
import { waterLookAt, type WaterSky } from './waterLook'
import type { WaterMap } from './waterMap'
import { NOISE_SIDE, waterNoise } from './waterNoise'
import type { WaterFloat, WaterRing } from './waterRings'
import { waterFragment, WATER_TEXTURE_UNITS } from './waterShader'
import { waterStripsOf } from './waterStrips'

const START_PX = 64
/** Far from every px of the world. */
const NOWHERE = [1e6, 1e6] as const
const NOTHING: Area = { x: 0, y: 0, width: 0, height: 0 }

/** What plays on the water now. */
export interface WaterScene {
  sky: WaterSky
  lamps: readonly MirroredLamp[]
  rings: readonly WaterRing[]
  float?: WaterFloat
  litter?: readonly AfloatLitter[]
}

type UniformValue = number | readonly number[]
type SetUniform = (name: string, value: UniformValue) => void
/** The parts of Phaser's Shader config the water uses (its types ask for all of them). */
type ShaderConfig = ConstructorParameters<typeof Phaser.GameObjects.Shader>[1]

let made = 0

/**
 * The shader's picture of the water, laid over its tiles. It is worked out at the art's own px, only where there is
 * water and only when it moves a step or the view leaves it, and shown as plain images in between: a phone's screen
 * has several times as many px, and working each of them out every frame costs more than twice as much
 * (docs/perf/baseline.md).
 */
export class WaterPicture {
  readonly people: MirroredPeople
  private readonly shader: Phaser.GameObjects.Shader
  /** Where the shader paints. */
  private readonly target: Phaser.Renderer.WebGL.DrawingContext
  /** One a strip of water: the land between the banks is neither painted nor shown. */
  private readonly images: Phaser.GameObjects.Image[] = []
  private readonly strips: FilledBlocks
  private readonly mapTexture: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper
  /** The part of the world painted last. */
  private painted: Area = NOTHING
  private seconds = 0
  private sinceStepMs: number = WATER_PICTURE.stepMs
  private framesSincePaint: number = WATER_PICTURE.framesApart
  /** What the shader has not been told yet: it keeps what it was told for the strips that follow. */
  private untold: Readonly<Record<string, UniformValue>> = {}

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly water: WaterMap,
    private readonly depth: number,
    private readonly kind: WaterKind,
  ) {
    const id = ++made
    const keys = {
      map: `agua-mapa-${id}`,
      noise: `agua-ruido-${id}`,
      people: `agua-gente-${id}`,
      picture: `agua-quadro-${id}`,
    }
    const renderer = scene.sys.renderer as Phaser.Renderer.WebGL.WebGLRenderer
    const bytes = (key: string, data: Uint8Array, width: number, height: number) => {
      const wrapper = renderer.createUint8ArrayTexture(data, width, height, false, false)
      return { wrapper, texture: scene.textures.addGLTexture(key, wrapper)! }
    }
    const map = bytes(keys.map, water.data, water.width, water.height)
    const noise = bytes(keys.noise, waterNoise(), NOISE_SIDE, NOISE_SIDE)
    this.mapTexture = map.wrapper
    this.people = new MirroredPeople(scene, keys.people, water)
    this.strips = waterStripsOf(water)
    // Never on the scene's list: it paints when told to.
    this.shader = new Phaser.GameObjects.Shader(
      scene,
      {
        // Phaser keeps programs by name.
        name: kind.foul ? 'agua-poluida' : 'agua',
        fragmentSource: waterFragment(kind),
        setupUniforms: (set: SetUniform) => this.tellShader(set),
      } as unknown as ShaderConfig,
      0,
      0,
      START_PX,
      START_PX,
      [map.texture, this.people.texture, noise.texture],
    )
    this.shader.setRenderToTexture(keys.picture)
    this.target = this.shader.drawingContext!
    this.target.setScissorEnable(true)
    this.shader.texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.shader.destroy()
      for (const key of Object.values(keys)) if (scene.textures.exists(key)) scene.textures.remove(key)
    })
  }

  /** The water's own clock (s). */
  get clock(): number {
    return this.seconds
  }

  /** The water map changed (something new is mirrored): the GPU takes it again. */
  mapChanged(): void {
    const { width, height, flipY, wrapS, wrapT, minFilter, magFilter, format } = this.mapTexture
    this.mapTexture.update(this.water.data as never, width, height, flipY, wrapS, wrapT, minFilter, magFilter, format)
  }

  /** Once a frame, after the camera moved. `sceneNow` is asked only when the water is painted again. */
  update(deltaMs: number, sceneNow: () => WaterScene): void {
    this.seconds = (this.seconds + deltaMs / 1000) % WATER_PICTURE.clockSeconds
    this.sinceStepMs += deltaMs
    this.framesSincePaint++
    const view = viewOf(this.scene.cameras.main, LIGHT_SHAKE_PAD)
    const wet = waterInView(view, this.water)
    if (!wet) return this.hide()
    const stepMs = WATER_PICTURE.stepMs / graphics.look.pace
    const steps = this.sinceStepMs >= stepMs && this.framesSincePaint >= WATER_PICTURE.framesApart
    if (!steps && holds(this.painted, wet)) return
    if (steps) this.sinceStepMs %= stepMs
    this.framesSincePaint = 0
    this.paint(pictureWindow(view, this.water), waterInView(view, this.water, WATER_PICTURE.marginPx)!, sceneNow())
  }

  /** Paints the strips of water of `area` into a picture that covers `window`, and shows them. */
  private paint(window: Area, area: Area, now: WaterScene): void {
    this.painted = sharedArea(area, window)!
    this.resize(window.width, window.height)
    this.people.draw(this.painted)
    this.untold = this.uniformsOf(window, now)
    const strips = this.strips.within(this.painted)
    while (this.images.length < strips.length)
      this.images.push(this.scene.add.image(0, 0, this.shader.texture).setOrigin(0, 0).setDepth(this.depth))
    this.images.forEach((image, i) => {
      const strip = strips[i]
      image.setVisible(strip !== undefined)
      if (!strip) return
      const x = strip.x - window.x
      const y = strip.y - window.y
      // Overlap by one pixel to hide seams.
      const width = Math.min(strip.width + 1, window.width - x)
      this.paintAround({ x, y, width, height: strip.height }, window)
      image.setPosition(window.x, window.y)
      image.setCrop(x, y, width, strip.height)
    })
  }

  /**
   * Paints a strip and a px more all round it. Where a strip's edge falls on the middle of a screen px, the GPU may
   * read the px just past it, which would still hold water of an earlier view: a blue line over the grass.
   */
  private paintAround({ x, y, width, height }: Area, { width: across, height: down }: Area): void {
    const left = Math.max(0, x - 1)
    const top = Math.max(0, y - 1)
    const right = Math.min(across, x + width + 1)
    const bottom = Math.min(down, y + height + 1)
    this.target.setScissorBox(left, top, right - left, bottom - top)
    this.shader.renderImmediate()
  }

  private hide(): void {
    this.painted = NOTHING
    for (const image of this.images) image.setVisible(false)
  }

  private resize(width: number, height: number): void {
    const { shader, target } = this
    if (target.width === width && target.height === height) return
    shader.setSize(width, height)
    target.resize(width, height)
    target.camera!.setSize(width, height)
    const frame = shader.texture.get()
    frame.source.width = width
    frame.source.height = height
    frame.setSize(width, height)
  }

  private tellShader(set: SetUniform): void {
    for (const [name, value] of Object.entries(this.untold)) set(name, value)
    this.untold = {}
  }

  private uniformsOf(
    window: Area,
    { sky, lamps, rings, float, litter = [] }: WaterScene,
  ): Record<string, UniformValue> {
    const look = waterLookAt(sky, this.kind)
    const near = lamps.filter((lamp) => isNear(lamp, window))
    const litterNear = litter.filter((piece) => isNear(piece, window))
    return {
      ...WATER_TEXTURE_UNITS,
      uWater: boxOf(this.water),
      uPicture: boxOf(window),
      uPeopleArea: boxOf(this.people.area),
      uTime: this.seconds,
      uGlitter: look.glitter,
      uRain: sky.rain,
      uLowSun: look.lowSun,
      uNight: sky.lights,
      uLampShine: sky.lamps,
      uFoam: this.kind.foam ? 1 : 0,
      uRingTones: look.ringTones,
      'uTone[0]': look.tones.flatMap(rgbOf),
      uShallow: rgbOf(this.kind.shallow),
      uSpark: rgbOf(look.spark),
      'uLamp[0]': filled(near, WATER_LAMP.most, 3, ({ x, y }) => [x, y, 1]),
      'uLampLight[0]': filled(near, WATER_LAMP.most, 3, ({ colour }) => rgbOf(colour)),
      'uRing[0]': filled(rings, WATER_RINGS.most, 4, ({ x, y, radius, strength }) => [x, y, radius, strength]),
      ...(this.kind.foul && {
        'uLitter[0]': filled(litterNear, WATER_LITTER.most, 3, ({ x, y, reach }) => [x, y, reach]),
      }),
      uCalm: float ? [float.x, float.y, FLOAT_CALM_PX] : [...NOWHERE, 0],
    }
  }
}

const boxOf = ({ x, y, width, height }: Area): number[] => [x, y, width, height]
const rgbOf = (colour: number): number[] => [16, 8, 0].map((shift) => ((colour >> shift) & 0xff) / 0xff)

/** A lamp's column reaches this far round its flame; litter parts the water less far. */
const LAMP_REACH_PX = 96
const isNear = ({ x, y }: { x: number; y: number }, { x: left, y: top, width, height }: Area): boolean =>
  x > left - LAMP_REACH_PX && x < left + width + LAMP_REACH_PX && y > top - LAMP_REACH_PX && y < top + height

/** The numbers of a uniform array of `length` items, zeroed past the last one. */
function filled<T>(items: readonly T[], length: number, numbers: number, of: (item: T) => number[]): number[] {
  const out = items.slice(0, length).flatMap(of)
  return [...out, ...new Array<number>(length * numbers - out.length).fill(0)]
}
