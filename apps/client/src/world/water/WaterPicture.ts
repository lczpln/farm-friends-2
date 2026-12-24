import Phaser from 'phaser'
import {
  FLOAT_CALM_PX,
  WATER_LAMP,
  WATER_PICTURE,
  WATER_RINGS,
  WATER_SHALLOW,
  type WaterKind,
} from '../../constants/water'
import { holds, viewOf } from '../viewWindow'
import { MirroredPeople } from './MirroredPeople'
import type { Area } from './mirrorPieces'
import { pictureWindow, waterInView } from './pictureWindow'
import type { MirroredLamp } from './WaterLamps'
import { waterLookAt, type WaterSky } from './waterLook'
import type { WaterMap } from './waterMap'
import { NOISE_SIDE, waterNoise } from './waterNoise'
import type { WaterFloat, WaterRing } from './waterRings'
import { WATER_FRAGMENT, WATER_TEXTURE_UNITS } from './waterShader'

const START_PX = 64
/** Far from every px of the world. */
const NOWHERE = [1e6, 1e6] as const

/** What plays on the water now. */
export interface WaterScene {
  sky: WaterSky
  lamps: readonly MirroredLamp[]
  rings: readonly WaterRing[]
  float?: WaterFloat
}

type SetUniform = (name: string, value: number | readonly number[]) => void
/** The parts of Phaser's Shader config the water uses (its types ask for all of them). */
type ShaderConfig = ConstructorParameters<typeof Phaser.GameObjects.Shader>[1]

let made = 0

/**
 * The shader's picture of the water, laid over its tiles. It is worked out at the art's own px, only when the water
 * moves a step or the view leaves it, and shown as a plain image in between: a phone's screen has several times as
 * many px, and working each of them out every frame costs more than twice as much (docs/perf/baseline.md).
 */
export class WaterPicture {
  readonly people: MirroredPeople
  private readonly shader: Phaser.GameObjects.Shader
  private readonly image: Phaser.GameObjects.Image
  private readonly mapTexture: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper
  private window: Area = { x: 0, y: 0, width: 0, height: 0 }
  private seconds = 0
  private sinceStepMs: number = WATER_PICTURE.stepMs
  private now: WaterScene = { sky: { minute: 0, lights: 0, rain: 0, cloud: 0 }, lamps: [], rings: [] }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly water: WaterMap,
    depth: number,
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
    this.shader = scene.add
      .shader(
        {
          name: 'agua',
          fragmentSource: WATER_FRAGMENT,
          setupUniforms: (set: SetUniform) => this.setUniforms(set),
        } as unknown as ShaderConfig,
        0,
        0,
        START_PX,
        START_PX,
        [map.texture, this.people.texture, noise.texture] as unknown as string[],
      )
      .setOrigin(0, 0)
      .setDepth(depth)
    this.shader.setRenderToTexture(keys.picture)
    scene.textures.get(keys.picture).setFilter(Phaser.Textures.FilterMode.NEAREST)
    this.image = scene.add.image(0, 0, keys.picture).setOrigin(0, 0).setDepth(depth)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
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
    const view = viewOf(this.scene.cameras.main)
    const wet = waterInView(view, this.water)
    this.image.setVisible(wet !== undefined)
    const steps = this.sinceStepMs >= WATER_PICTURE.stepMs
    const window = wet && pictureWindow(view, this.water)
    const resized = window?.width !== this.window.width || window.height !== this.window.height
    const paints = wet !== undefined && (steps || resized || !holds(this.window, wet))
    this.shader.setVisible(paints)
    if (!paints || !window) return
    if (steps) this.sinceStepMs %= WATER_PICTURE.stepMs
    // Between two steps the picture only follows the view.
    if (resized || !holds(this.window, wet)) this.moveTo(window)
    this.now = sceneNow()
    this.people.draw(this.window)
  }

  private moveTo(window: Area): void {
    this.window = window
    this.shader.setSize(window.width, window.height)
    this.image.setPosition(window.x, window.y).setDisplaySize(window.width, window.height)
  }

  private setUniforms(set: SetUniform): void {
    const { water, window, people, now } = this
    const look = waterLookAt(now.sky, this.kind)
    for (const [name, unit] of Object.entries(WATER_TEXTURE_UNITS)) set(name, unit)
    set('uWater', boxOf(water))
    set('uPicture', boxOf(window))
    set('uPeopleArea', boxOf(people.area))
    set('uTime', this.seconds)
    set('uGlitter', look.glitter)
    set('uRain', now.sky.rain)
    set('uLowSun', look.lowSun)
    set('uNight', now.sky.lights)
    set('uFoam', this.kind.foam ? 1 : 0)
    set('uRingTones', look.ringTones)
    set('uTone[0]', look.tones.flatMap(rgbOf))
    set('uShallow', rgbOf(WATER_SHALLOW))
    set('uSpark', rgbOf(look.spark))
    const lamps = now.lamps.filter((lamp) => isNear(lamp, window))
    set(
      'uLamp[0]',
      filled(lamps, WATER_LAMP.most, 3, ({ x, y }) => [x, y, 1]),
    )
    set(
      'uLampLight[0]',
      filled(lamps, WATER_LAMP.most, 3, ({ colour }) => rgbOf(colour)),
    )
    set(
      'uRing[0]',
      filled(now.rings, WATER_RINGS.most, 4, ({ x, y, radius, strength }) => [x, y, radius, strength]),
    )
    set('uCalm', now.float ? [now.float.x, now.float.y, FLOAT_CALM_PX] : [...NOWHERE, 0])
  }
}

const boxOf = ({ x, y, width, height }: Area): number[] => [x, y, width, height]
const rgbOf = (colour: number): number[] => [16, 8, 0].map((shift) => ((colour >> shift) & 0xff) / 0xff)

/** A lamp's column reaches this far round its flame. */
const LAMP_REACH_PX = 96
const isNear = ({ x, y }: MirroredLamp, { x: left, y: top, width, height }: Area): boolean =>
  x > left - LAMP_REACH_PX && x < left + width + LAMP_REACH_PX && y > top - LAMP_REACH_PX && y < top + height

/** The numbers of a uniform array of `length` items, zeroed past the last one. */
function filled<T>(items: readonly T[], length: number, numbers: number, of: (item: T) => number[]): number[] {
  const out = items.slice(0, length).flatMap(of)
  return [...out, ...new Array<number>(length * numbers - out.length).fill(0)]
}
