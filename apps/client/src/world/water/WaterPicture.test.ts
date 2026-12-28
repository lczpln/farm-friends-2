import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { WATER_KINDS, WATER_PICTURE } from '../../constants/water'
import { CLEAR_WATER_SKY } from './waterLook'
import { TILE_PX, waterMapOf } from './waterMap'
import { WaterPicture } from './WaterPicture'

const { scissor } = vi.hoisted(() => ({ scissor: vi.fn() }))
vi.mock('phaser', () => ({
  default: {
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Textures: { FilterMode: { NEAREST: 0 } },
    GameObjects: {
      Shader: class {
        drawingContext = {
          setScissorEnable: vi.fn(),
          setScissorBox: scissor,
          resize: vi.fn(),
          camera: { setSize: vi.fn() },
        }
        texture = { setFilter: vi.fn(), get: () => ({ source: {}, setSize: vi.fn() }) }
        setRenderToTexture = vi.fn()
        setSize = vi.fn()
        renderImmediate = vi.fn()
      },
    },
  },
}))

it('paints every displayed strip pixel, including the overlap, without crossing the texture edge', () => {
  const { width, height } = WATER_PICTURE.block
  // A dry block separates the strips. No neighbour will clear the first strip's extra column.
  const span = 3 * width
  const pixels = Uint8Array.from({ length: span * height }, (_, i) =>
    Math.floor((i % span) / width) === 1 ? TILE_PX.land : TILE_PX.water,
  )
  const water = waterMapOf(-width, 0, span, height, pixels)
  const crop = vi.fn()
  const image = {
    setOrigin: () => image,
    setDepth: () => image,
    setVisible: vi.fn(),
    setPosition: vi.fn(),
    setCrop: crop,
  }
  const scene = {
    cameras: { main: { scrollX: -width, scrollY: 0, width: span, height, zoom: 1 } },
    add: { image: () => image },
    events: { once: vi.fn() },
    sys: { renderer: { createUint8ArrayTexture: vi.fn() } },
    textures: { addGLTexture: vi.fn(), addDynamicTexture: () => ({ setFilter: vi.fn() }) },
  } as unknown as Phaser.Scene
  const picture = new WaterPicture(scene, water, 0, WATER_KINDS.stream)
  const sky = { minute: 720, lights: 0, lamps: 0, moonlight: 0, ...CLEAR_WATER_SKY }
  picture.update(100, () => ({ sky, lamps: [], rings: [] }))

  expect(scissor.mock.calls).toEqual(crop.mock.calls)
  expect(crop.mock.calls).toEqual([
    [0, 0, width + 1, height],
    [2 * width, 0, width, height],
  ])
})
