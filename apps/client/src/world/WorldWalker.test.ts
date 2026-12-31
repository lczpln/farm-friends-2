import { CollisionGrid, tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import type { Player } from '../entities/Player'
import { WorldWalker } from './WorldWalker'

vi.mock('../view/keepScreensFixed', () => ({ keepScreensFixed: () => undefined }))
vi.mock('../input/tapsOnly', () => ({ tapsOnly: () => undefined }))
vi.mock('../view/PixelCamera', () => ({
  PixelCamera: class {
    following = true
    update = () => undefined
  },
}))

const FRAME_MS = 16

/** The parts of a player the walker drives: a path that ends when stopped. */
class FakePlayer {
  readonly position = vec2(1.5, 1.5)
  readonly sprite = {}
  readonly areaScale = 1
  isWalkingPath = false
  pathDestination: Vec2 | undefined
  walkPath = (path: readonly Vec2[]) => {
    this.isWalkingPath = true
    this.pathDestination = path.at(-1)
  }
  stopPath = () => (this.isWalkingPath = false)
  face = vi.fn()
  update = () => undefined
  placeAt = (x: number, y: number) => {
    this.isWalkingPath = false
    Object.assign(this.position, { x, y } satisfies Vec2)
  }
}

function walkerOn(player: FakePlayer, setPosition = vi.fn()): WorldWalker {
  const image = { setDepth: () => image, setVisible: () => image, setPosition, visible: true }
  setPosition.mockReturnValue(image)
  const scene = { game: {}, cameras: { main: { setZoom: () => undefined } }, add: { image: () => image } }
  return new WorldWalker(
    scene as unknown as Phaser.Scene,
    player as unknown as Player,
    new CollisionGrid(10, 10),
    undefined,
  )
}

it('drops what waited for the end of a walk when the server puts the farmer back', () => {
  const player = new FakePlayer()
  const walker = walkerOn(player)
  const steal = vi.fn()
  expect(walker.walkTo(8.5, 8.5, steal)).toBe(true)
  walker.putBack({ x: 2.5, y: 2.5 })
  walker.update(FRAME_MS)
  expect(player.position).toMatchObject({ x: 2.5, y: 2.5 })
  expect(steal).not.toHaveBeenCalled()
})

it('breaks a walk off and goes on with it later, to do then what waited for its end', () => {
  const player = new FakePlayer()
  const walker = walkerOn(player)
  const enter = vi.fn()
  walker.walkTo(8.5, 8.5, enter)
  const goOn = walker.breakOff()
  walker.update(FRAME_MS)
  expect(player.isWalkingPath).toBe(false)
  expect(enter).not.toHaveBeenCalled()
  goOn()
  expect(player.isWalkingPath).toBe(true)
  player.stopPath()
  walker.update(FRAME_MS)
  expect(enter).toHaveBeenCalledTimes(1)
})

it('uses a thing at once when already beside it, else at the end of the walk, facing it', () => {
  const player = new FakePlayer()
  const walker = walkerOn(player)
  const use = vi.fn()
  walker.walkBeside({ position: vec2(2, 1.5) }, use)
  expect(use).toHaveBeenCalledTimes(1)
  expect(player.face).toHaveBeenLastCalledWith(2, 1.5)
  walker.walkBeside({ position: vec2(8, 8) }, use)
  expect(player.isWalkingPath).toBe(true)
  walker.update(FRAME_MS)
  expect(use).toHaveBeenCalledTimes(1)
  player.stopPath()
  walker.update(FRAME_MS)
  expect(use).toHaveBeenCalledTimes(2)
  expect(player.face).toHaveBeenLastCalledWith(8, 8)
})

it('frames the whole cell of a plant it walks to, not the spot where the farmer stops', () => {
  const marker = vi.fn()
  const plant = vec2(6.5, 4.5)
  walkerOn(new FakePlayer(), marker).walkBeside({ position: plant, gap: 0.75, isCell: true }, vi.fn())
  const { x, y } = tileToWorld(plant.x, plant.y, vec2())
  expect(marker).toHaveBeenCalledExactlyOnceWith(x, y)
})
