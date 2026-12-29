import type { DecorationId, MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import { it, expect, vi } from 'vitest'
import type { GameAudio } from '../audio/GameAudio'
import { STORM_LIGHT } from '../constants/weather'
import type { WorldLighting } from '../world/WorldLighting'
import { DecorationMotion } from './DecorationMotion'

function fixture(piece: DecorationId) {
  const hour = { minute: 0, lamps: 0 }
  const dark = vi.fn()
  const lighting = { hour, carryBonfire: vi.fn(() => dark), carryLights: vi.fn(() => dark) }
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
it('runs what the wind moves faster in a breeze, and leaves a flower bed to its own sway', () => {
  const fromFirstFrame = vi.spyOn(Math, 'random').mockReturnValue(0)
  const almostNextFrame = 90
  const frameOf = (piece: DecorationId) => {
    const { image, tick } = fixture(piece)
    tick(almostNextFrame)
    return image.frame.name
  }
  expect(frameOf('rede')).toBe('pilha_movimento-rede 0')
  expect(frameOf('varal-de-roupas')).toBe('pilha_movimento-varal-de-roupas 1')
  expect(frameOf('canteiro-de-margaridas')).toBe('canteiro-de-margaridas')
  fromFirstFrame.mockRestore()
})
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
it('plays the drawings of a gate decoration, and its lit ones once the lamps are on', () => {
  const { image, tick, hour } = fixture('porteira-sao-joao')
  const drawingsSeen = () => {
    const seen = new Set<string>()
    for (let n = 0; n < 60; n++) {
      tick(100)
      seen.add(image.frame.name)
    }
    return seen
  }
  const byDay = drawingsSeen()
  hour.lamps = 1
  const byNight = drawingsSeen()
  expect(byDay.size).toBeGreaterThan(1)
  expect(byNight.size).toBe(byDay.size)
  expect([...byNight].filter((frame) => byDay.has(frame))).toEqual([])
})
it('blinks the light with the lit frame at night and releases it on removal', () => {
  const { image, item, tick, hour, lighting, dark } = fixture('arvore-de-natal')
  tick(100)
  expect(image.frame.name).toBe('arvore-de-natal')
  hour.lamps = 1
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
  hour.lamps = 1
  tick(100)
  image.x += 1000
  tick(100)
  expect(lighting.carryBonfire).toHaveBeenCalledExactlyOnceWith(image)
  expect(lighting.carryLights).not.toHaveBeenCalled()
  expect(dark).not.toHaveBeenCalled()
  item.dispose()
  expect(dark).toHaveBeenCalledOnce()
})
it('lights the lamps in a storm by day and puts them out as it clears', () => {
  const { tick, hour, lighting, dark } = fixture('lampiao')
  tick(0)
  expect(lighting.carryLights).not.toHaveBeenCalled()
  hour.lamps = STORM_LIGHT.lamps
  tick(0)
  expect(lighting.carryLights).toHaveBeenCalledOnce()
  hour.lamps = 0
  tick(0)
  expect(dark).toHaveBeenCalledOnce()
})
it('plays the lit frames of a lamp in a storm by day', () => {
  const { image, tick, hour } = fixture('lanterna-de-papel')
  hour.lamps = STORM_LIGHT.lamps
  tick(100)
  expect(image.frame.name).not.toBe('lanterna-de-papel')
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
