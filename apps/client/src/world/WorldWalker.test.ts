import { CollisionGrid, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import type { Player } from '../entities/Player'
import { WorldWalker } from './WorldWalker'

vi.mock('../view/keepScreensFixed', () => ({ keepScreensFixed: () => undefined }))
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
  walkPath = () => (this.isWalkingPath = true)
  update = () => undefined
  placeAt = (x: number, y: number) => {
    this.isWalkingPath = false
    Object.assign(this.position, { x, y } satisfies Vec2)
  }
}

it('drops what waited for the end of a walk when the server puts the farmer back', () => {
  const image = { setDepth: () => image, setVisible: () => image, setPosition: () => image, visible: true }
  const scene = { game: {}, cameras: { main: { setZoom: () => undefined } }, add: { image: () => image } }
  const player = new FakePlayer()
  const walker = new WorldWalker(
    scene as unknown as Phaser.Scene,
    player as unknown as Player,
    new CollisionGrid(10, 10),
    undefined,
  )
  const steal = vi.fn()
  expect(walker.walkTo(8.5, 8.5, steal)).toBe(true)
  walker.putBack({ x: 2.5, y: 2.5 })
  walker.update(FRAME_MS)
  expect(player.position).toMatchObject({ x: 2.5, y: 2.5 })
  expect(steal).not.toHaveBeenCalled()
})
