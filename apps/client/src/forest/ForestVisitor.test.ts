import { readFileSync } from 'node:fs'
import type Phaser from 'phaser'
import { afterEach, expect, it, vi } from 'vitest'
import { CharacterSheets } from '../entities/characterSheets'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { ForestVisitor, type VisitorObserver } from './ForestVisitor'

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

function setup(observer?: VisitorObserver, game = {}) {
  vi.useFakeTimers()
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const sheets = new CharacterSheets(new Map(), '')
  vi.spyOn(CharacterSheets, 'of').mockReturnValue(sheets)
  const release = vi.fn()
  const acquire = vi.spyOn(sheets, 'acquire').mockResolvedValue(release)
  const sprite = { ...image(), once: vi.fn(), setFrame: vi.fn(), willRender: vi.fn(() => true), width: 64, height: 64 }
  const foot = image()
  const cast = image()
  const shutdown = vi.fn()
  const camera = { zoom: 1, worldView: { left: -120, right: 120, top: -100, bottom: 100 } }
  const scene = {
    game,
    cameras: { main: camera },
    events: { once: shutdown },
    registry: { get: () => ({ turn: 0, length: 1, strength: 0.3 }) },
    cache: { json: { get: () => sheet } },
    add: { sprite: () => sprite, image: vi.fn().mockReturnValueOnce(foot).mockReturnValueOnce(cast) },
  }
  const visitor = new ForestVisitor(scene as unknown as Phaser.Scene, observer)
  const tree = { visible: true, x: 20, y: 30, depth: 30 } as Phaser.GameObjects.Image
  const tick = (hidden = false, now = 1000) => visitor.update(tree, 95, hidden, now, 500)
  const visible = () => [sprite.visible, foot.visible, cast.visible]
  return { tick, acquire, release, shutdown, sprite, visitor, visible, camera }
}

it('needs an uninterrupted look at the exposed face, with the game uncovered and the tab visible', async () => {
  const doc = { visibilityState: 'visible' }
  vi.stubGlobal('document', doc)
  const seen = vi.fn()
  let playing = false
  const { tick, sprite, camera } = setup({ band: () => (playing ? { top: 25, bottom: 170 } : undefined), seen })
  const look = (ticks = 8) => {
    for (let i = 0; i < ticks; i++) tick()
  }
  tick()
  await vi.advanceTimersByTimeAsync(0)
  look() // Loader or menu.
  playing = true
  look(3)
  camera.worldView.left = 0 // The trunk is visible, the left-hand face is clipped.
  look()
  camera.worldView.left = -120
  doc.visibilityState = 'hidden'
  look()
  doc.visibilityState = 'visible'
  sprite.willRender.mockReturnValue(false)
  look()
  sprite.willRender.mockReturnValue(true)
  look(3)
  tick(true) // Another farmer startled the visitor.
  look(3)
  expect(seen).not.toHaveBeenCalled()
  look()
  expect(seen).toHaveBeenCalledExactlyOnceWith(95, { left: -120, top: -75, right: 120, bottom: 70 })
})

it('clicks only once per night through menu, camera, ducking, sight retries and reconnects, even after solving', async () => {
  vi.stubGlobal('document', { visibilityState: 'visible' })
  const game = {}
  const call = { player: 'Lua', prepare: vi.fn(), ready: () => true, play: vi.fn() }
  let covered = true
  const observer = { band: () => (covered ? undefined : { top: 0, bottom: 200 }), seen: vi.fn(), call }
  const { visitor, tick, camera } = setup(observer, game)
  const frames = (count: number) => {
    for (let i = 0; i < count; i++) tick()
  }
  tick()
  await vi.advanceTimersByTimeAsync(0)
  frames(8)
  covered = false
  camera.worldView.left = 0
  frames(8)
  expect(call.play).not.toHaveBeenCalled()
  camera.worldView.left = -120
  frames(5)
  expect(call.play).toHaveBeenCalledOnce()
  visitor.clear()
  frames(70)
  tick(true)
  frames(6)
  expect(observer.seen.mock.calls.length).toBeGreaterThan(1)
  expect(call.play).toHaveBeenCalledOnce()
  // The sketch is already solved: the room needs no further reports.
  const again = setup({ ...observer, seen: () => {} }, game)
  again.tick()
  await vi.advanceTimersByTimeAsync(0)
  for (let i = 0; i < 6; i++) again.tick()
  expect(call.play).toHaveBeenCalledOnce()
  again.visitor.clear()
  for (let i = 0; i < 6; i++) again.tick(false, 86401000)
  expect(call.play).toHaveBeenCalledTimes(2)
})

it('reports on time if the audio is late and waits for an uncovered face to play it', async () => {
  vi.stubGlobal('document', { visibilityState: 'visible' })
  const call = { player: 'Lu', prepare: vi.fn(), ready: vi.fn(() => false), play: vi.fn() }
  const seen = vi.fn()
  let covered = false
  const { tick } = setup({ band: () => (covered ? undefined : { top: 0, bottom: 200 }), seen, call })
  tick()
  await vi.advanceTimersByTimeAsync(0)
  for (let i = 0; i < 5; i++) tick()
  expect(seen).toHaveBeenCalledOnce()
  covered = true
  call.ready.mockReturnValue(true)
  tick()
  expect(call.play).not.toHaveBeenCalled()
  covered = false
  for (let i = 0; i < 5; i++) tick()
  expect(call.prepare).toHaveBeenCalledOnce()
  expect(call.play).toHaveBeenCalledOnce()
})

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
