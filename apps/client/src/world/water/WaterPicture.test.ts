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

it('paints a px more than it shows all round each strip, without crossing the texture edge', () => {
  const { width, height } = WATER_PICTURE.block
  // Dry blocks beside, between and under the strips: no neighbour clears what lies just past them.
  const span = 4 * width
  const depth = 3 * height
  const isWet = (x: number, y: number) => [0, 2].includes(Math.floor(x / width)) && Math.floor(y / height) === 1
  const pixels = Uint8Array.from({ length: span * depth }, (_, i) =>
    isWet(i % span, Math.floor(i / span)) ? TILE_PX.water : TILE_PX.land,
  )
  const water = waterMapOf(-width, 0, span, depth, pixels)
  const crop = vi.fn()
  const image = {
    setOrigin: () => image,
    setDepth: () => image,
    setVisible: vi.fn(),
    setPosition: vi.fn(),
    setCrop: crop,
  }
  const scene = {
    cameras: { main: { scrollX: -width, scrollY: 0, width: span, height: depth, zoom: 1 } },
    add: { image: () => image },
    events: { once: vi.fn() },
    sys: { renderer: { createUint8ArrayTexture: vi.fn() } },
    textures: { addGLTexture: vi.fn(), addDynamicTexture: () => ({ setFilter: vi.fn() }) },
  } as unknown as Phaser.Scene
  const picture = new WaterPicture(scene, water, 0, WATER_KINDS.stream)
  const sky = { minute: 720, lights: 0, lamps: 0, moonlight: 0, ...CLEAR_WATER_SKY }
  picture.update(100, () => ({ sky, lamps: [], rings: [] }))

  expect(crop.mock.calls).toEqual([
    [0, height, width + 1, height],
    [2 * width, height, width + 1, height],
  ])
  expect(scissor.mock.calls).toEqual([
    [0, height - 1, width + 2, height + 2],
    [2 * width - 1, height - 1, width + 3, height + 2],
  ])
})
