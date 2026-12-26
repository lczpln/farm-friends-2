import { readFileSync } from 'node:fs'
import type Phaser from 'phaser'
import { afterEach, expect, it, vi } from 'vitest'
import { CharacterSheets } from '../entities/characterSheets'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { ForestVisitor } from './ForestVisitor'

vi.mock('phaser', () => ({ default: { TintModes: { FILL: 1 } } }))

const sheet: AsepriteSheet = JSON.parse(
  readFileSync(new URL('../../public/assets/atelier/personagens/et-bilu.json', import.meta.url), 'utf8'),
)

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function image() {
  return {
    visible: true,
    texture: { key: 'et' },
    frame: { name: '' },
    setVisible(visible: boolean) {
      this.visible = visible
      return this
    },
    setAlpha: vi.fn().mockReturnThis(),
    setTint: vi.fn().mockReturnThis(),
    setTintMode: vi.fn().mockReturnThis(),
    setTexture: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setOrigin: vi.fn().mockReturnThis(),
    setFlipX: vi.fn().mockReturnThis(),
    setAngle: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
  }
}

function setup() {
  vi.useFakeTimers()
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const sheets = new CharacterSheets(new Map(), '')
  vi.spyOn(CharacterSheets, 'of').mockReturnValue(sheets)
  const release = vi.fn()
  const acquire = vi.spyOn(sheets, 'acquire').mockResolvedValue(release)
  const sprite = { ...image(), once: vi.fn(), setFrame: vi.fn(), width: 64, height: 64 }
  const foot = image()
  const cast = image()
  const shutdown = vi.fn()
  const scene = {
    events: { once: shutdown },
    registry: { get: () => ({ turn: 0, length: 1, strength: 0.3 }) },
    cache: { json: { get: () => sheet } },
    add: { sprite: () => sprite, image: vi.fn().mockReturnValueOnce(foot).mockReturnValueOnce(cast) },
  }
  const visitor = new ForestVisitor(scene as unknown as Phaser.Scene)
  const tree = { visible: true, x: 20, y: 30, depth: 30 } as Phaser.GameObjects.Image
  const tick = (hidden = false) => visitor.update(tree, 95, hidden, 1000, 500)
  const visible = () => [sprite.visible, foot.visible, cast.visible]
  return { tick, acquire, release, shutdown, sprite, visitor, visible }
}

it('loads on sight, retries a failed request once after five seconds and never queues duplicates', async () => {
  const { tick, acquire, visible } = setup()
  acquire.mockRejectedValueOnce(new Error('offline'))
  tick(true)
  expect(acquire).not.toHaveBeenCalled()
  tick()
  tick()
  await vi.advanceTimersByTimeAsync(4999)
  tick()
  expect(acquire).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  tick()
  tick()
  await vi.advanceTimersByTimeAsync(0)
  tick()
  expect(acquire).toHaveBeenCalledTimes(2)
  expect(visible()).toEqual([true, true, true])
})

it('hides both shadows from first load until emergence and on ducking, disconnect or felling', async () => {
  const { tick, visitor, sprite, visible } = setup()
  tick()
  await vi.advanceTimersByTimeAsync(0)
  expect(visible()).toEqual([false, false, false])
  tick()
  expect(sprite.setOrigin).toHaveBeenCalledWith(31 / 64, 48 / 64)
  expect(sprite.setFrame).toHaveBeenCalledWith('espiar-left 5')
  expect(visible()).toEqual([true, true, true])
  tick(true)
  expect(visible()).toEqual([false, false, false])
  tick()
  visitor.clear()
  expect(visible()).toEqual([false, false, false])
})

it('releases an atlas that arrives after leaving the hill', async () => {
  const { tick, shutdown, release } = setup()
  tick()
  shutdown.mock.calls[0]![1]()
  await vi.advanceTimersByTimeAsync(0)
  expect(release).toHaveBeenCalledOnce()
})
