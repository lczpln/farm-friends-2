import type { DecorationId, MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import { it, expect, vi } from 'vitest'
import type { GameAudio } from '../audio/GameAudio'
import type { WorldLighting } from '../world/WorldLighting'
import { DecorationMotion } from './DecorationMotion'

function fixture(piece: DecorationId) {
  const hour = { minute: 0, lights: 0 }
  const dark = vi.fn()
  const lighting = { hour, carryPieceLights: vi.fn(() => dark), carryLights: vi.fn(() => dark) }
  const radio = { stop: vi.fn(), setLevel: vi.fn() }
  const audio = { play: vi.fn(), load: vi.fn(), levelLoop: vi.fn(() => radio) }
  const image = {
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    visible: true,
    frame: { name: String(piece) },
    texture: {
      has: (name: string) => name.endsWith(' 0') || name.endsWith(' 1'),
      get: () => ({ customData: { duration: 100 } }),
    },
    setFrame(name: string) {
      this.frame.name = name
    },
  }
  const item = new DecorationMotion(
    { piece, position: { x: 0, y: 0 } } as MapPiece,
    image as unknown as Phaser.GameObjects.Image,
    lighting as unknown as WorldLighting,
    audio as unknown as GameAudio,
  )
  function tick(delta: number, distance = 0) {
    item.update(
      delta,
      0,
      { top: -100, left: -100, bottom: 100, right: 100 } as Phaser.Geom.Rectangle,
      { x: distance, y: 0 },
      10,
      false,
      false,
    )
  }
  return { hour, lighting, radio, audio, image, item, tick, dark }
}
it('holds the frame while out of view and resumes on the same beat', () => {
  const { image, tick } = fixture('rede')
  tick(0)
  const first = image.frame.name
  image.x = 1000
  tick(100)
  image.x = 0
  tick(0)
  expect(image.frame.name).toBe(first)
  tick(100)
  expect(image.frame.name).not.toBe(first)
})
it('blinks the light with the lit frame at night and releases it on removal', () => {
  const { image, item, tick, hour, lighting, dark } = fixture('arvore-de-natal')
  tick(100)
  expect(image.frame.name).toBe('arvore-de-natal')
  hour.lights = 1
  tick(0)
  if (image.frame.name.endsWith(' 0')) tick(100)
  expect(lighting.carryLights).toHaveBeenCalledTimes(1)
  tick(100)
  expect(dark).toHaveBeenCalledTimes(1)
  tick(100)
  item.dispose()
  expect(dark).toHaveBeenCalledTimes(2)
})
it('lights a newly placed bonfire once, follows its image and clears it on storage', () => {
  const { image, item, tick, hour, lighting, dark } = fixture('fogueira')
  hour.lights = 1
  tick(100)
  image.x += 1000
  tick(100)
  expect(lighting.carryPieceLights).toHaveBeenCalledExactlyOnceWith(image)
  expect(lighting.carryLights).not.toHaveBeenCalled()
  expect(dark).not.toHaveBeenCalled()
  item.dispose()
  expect(dark).toHaveBeenCalledOnce()
})
it('stops and resumes one radio loop across the hearing radius', () => {
  const { item, tick, audio, radio } = fixture('radio-de-pilha')
  for (const distance of [1, 3, 20, 25, 2]) {
    tick(16, distance)
    item.tuneRadio(true)
  }
  expect(audio.levelLoop).toHaveBeenCalledTimes(2)
  expect(radio.stop).toHaveBeenCalledTimes(1)
  item.tuneRadio(false)
  expect(radio.stop).toHaveBeenCalledTimes(2)
})
