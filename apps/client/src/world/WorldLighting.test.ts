import { moonInPhase, type MoonPhase } from '@ff2/shared'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import {
  CARRIED_LIGHT_LIFT,
  FLICKER_STEP_MS,
  GLOW_ATLAS_KEY,
  LIGHT_SHAKE_PAD,
  ROOM_MOONLIGHT,
  DIMMEST_MOONLIGHT,
  MOONLIT_NIGHT,
} from '../constants/lighting'
import { CLOUD_LIGHT, STORM_LIGHT } from '../constants/weather'
import { daylightAt, lightMapColour } from './daylight'
import { WorldLighting } from './WorldLighting'

vi.mock('phaser', () => ({
  default: {
    BlendModes: { ADD: 1, MULTIPLY: 2 },
    Scale: { Events: { RESIZE: 'resize' } },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  },
}))
vi.mock('./Atmosphere', () => ({
  Atmosphere: class {
    update = vi.fn()
  },
}))
vi.mock('./PieceLighting', () => ({
  PieceLighting: class {
    update = vi.fn()
  },
}))
vi.mock('./glowTexture', () => ({ glowAtlas: vi.fn() }))
vi.mock('./lightBlend', () => ({ lightBlendMode: () => 0 }))

function night(minute = 22 * 60, grassAt?: (x: number) => boolean, phase: MoonPhase = 'cheia') {
  const camera = { scrollX: 0, scrollY: 0 }
  const time = { now: 0 }
  const bounds = { x: 0, y: 0, width: 360, height: 640 }
  const map = {
    ...bounds,
    setOrigin: () => map,
    resize: (width: number, height: number) => Object.assign(map, { width, height }),
    setPosition: (x: number, y: number) => Object.assign(map, { x, y }),
    setScrollFactor: () => map,
    setDepth: () => map,
    setBlendMode: () => map,
    setVisible: () => map,
    fill: vi.fn(),
    stamp: vi.fn(),
    render: vi.fn(),
  }
  const halo: Record<string, unknown> = {}
  for (const call of ['setDepth', 'setBlendMode', 'setTint', 'setVisible', 'setPosition', 'setAlpha', 'setScale'])
    halo[call] = () => halo
  const scene = {
    time,
    cameras: { main: camera },
    scale: { ...bounds, on: vi.fn() },
    events: { once: vi.fn() },
    add: { renderTexture: () => map, image: () => halo },
  } as unknown as Phaser.Scene
  const light = new WorldLighting(scene, { bounds, grassAt }, { minute, moon: moonInPhase(phase) })
  function pan(x: number) {
    camera.scrollX = x
    map.stamp.mockClear()
    map.render.mockClear()
    time.now += FLICKER_STEP_MS
    light.update(time.now)
  }
  return { map, light, pan }
}

it('lights the whole view with the hour and its glow, so no edge of the map shows on what stands past it', () => {
  const { light, map, pan } = night()
  pan(0)
  expect(map.fill).toHaveBeenLastCalledWith(lightMapColour(MOONLIT_NIGHT.colour, MOONLIT_NIGHT.glow), 1)
  light.setInterior([])
  pan(1)
  expect(map.fill).toHaveBeenLastCalledWith(
    lightMapColour(daylightAt(22 * 60, undefined, undefined, ROOM_MOONLIGHT).colour),
    1,
  )
})

it('hides the full moon behind a storm, and is no darker then than any stormy night', () => {
  const { colour, glow } = daylightAt(22 * 60, undefined, undefined, DIMMEST_MOONLIGHT)
  for (const phase of ['cheia', 'nova'] as const) {
    const { light, map, pan } = night(undefined, undefined, phase)
    light.setCloud(CLOUD_LIGHT.storm)
    pan(0)
    expect(map.fill).toHaveBeenLastCalledWith(lightMapColour(colour, glow), 1)
  }
})

it('darkens the day in a storm and lights the lamps', () => {
  const day = night(12 * 60)
  day.light.addLight(180, 300, 'lampGround')
  day.pan(0)
  expect(day.map.stamp).not.toHaveBeenCalled()
  expect(day.light.hour.lamps).toBe(0)
  day.light.setCloud(CLOUD_LIGHT.storm, 1)
  day.pan(0)
  // By day still, but what is lit at night is lit.
  expect(day.light.hour).toMatchObject({ lights: 0, lamps: STORM_LIGHT.lamps })
  expect(day.map.fill).toHaveBeenLastCalledWith(lightMapColour(STORM_LIGHT.colour), 1)
  expect(day.map.stamp).toHaveBeenCalled()
})

it("weakens a lamp's circle where it falls on grass", () => {
  const { light, map, pan } = night(undefined, (x) => x > 100)
  light.addLight(50, 300, 'lampGround')
  light.carryLights({ x: 180, y: 300 }, [{ kind: 'lampGround', x: 0, y: 0 }])
  pan(0)
  expect(map.stamp.mock.calls.map(([, kind]) => kind as string)).toEqual(['lampGround', 'lampGrass'])
})

it('moves the steady player pool with the view, clears it offscreen and restores it on reentry', () => {
  const { light, map, pan } = night()
  const player = { x: 180, y: 300 }
  light.carry(player)
  pan(0)
  pan(100)
  expect(map.stamp).toHaveBeenCalledWith(
    GLOW_ATLAS_KEY,
    'carried',
    80 + LIGHT_SHAKE_PAD,
    300 + LIGHT_SHAKE_PAD - CARRIED_LIGHT_LIFT,
    expect.anything(),
  )
  pan(500)
  expect(map.render).toHaveBeenCalledOnce()
  expect(map.stamp).not.toHaveBeenCalled()
  pan(510)
  expect(map.render).not.toHaveBeenCalled()
  pan(-40)
  expect(map.stamp).toHaveBeenCalledWith(
    GLOW_ATLAS_KEY,
    'carried',
    220 + LIGHT_SHAKE_PAD,
    300 + LIGHT_SHAKE_PAD - CARRIED_LIGHT_LIFT,
    expect.anything(),
  )
  player.x += 10
  pan(-40)
  expect(map.stamp).toHaveBeenCalledWith(
    GLOW_ATLAS_KEY,
    'carried',
    230 + LIGHT_SHAKE_PAD,
    300 + LIGHT_SHAKE_PAD - CARRIED_LIGHT_LIFT,
    expect.anything(),
  )
})

it('restores a house pool without the farmer and ignores offscreen flicker while idle', () => {
  const { light, map, pan } = night()
  light.carryLights({ x: 180, y: 300 }, [{ kind: 'groundPool', x: -78, y: 22 }])
  light.addLight(2000, 2000, 'lampGround')
  pan(500)
  pan(0)
  expect(map.stamp).toHaveBeenCalledWith(
    GLOW_ATLAS_KEY,
    'groundPool',
    102 + LIGHT_SHAKE_PAD,
    322 + LIGHT_SHAKE_PAD,
    expect.anything(),
  )
  pan(0)
  expect(map.render).not.toHaveBeenCalled()
})

it('keeps a mine torch pool anchored and flickering only while visible', () => {
  const { light, map, pan } = night()
  pan(0)
  light.addLight(150, 200, 'torchGround')
  pan(0)
  expect(map.render).toHaveBeenCalledOnce()
  pan(40)
  expect(map.stamp).toHaveBeenCalledWith(
    GLOW_ATLAS_KEY,
    'torchGround',
    110 + LIGHT_SHAKE_PAD,
    200 + LIGHT_SHAKE_PAD,
    expect.anything(),
  )
  const alpha = map.stamp.mock.calls[0]![4].alpha
  pan(40)
  expect(map.render).toHaveBeenCalledOnce()
  expect(map.stamp.mock.calls[0]![4].alpha).not.toBe(alpha)
  pan(600)
  expect(map.stamp).not.toHaveBeenCalled()
  pan(600)
  expect(map.render).not.toHaveBeenCalled()
  pan(0)
  expect(map.stamp).toHaveBeenCalledWith(
    GLOW_ATLAS_KEY,
    'torchGround',
    150 + LIGHT_SHAKE_PAD,
    200 + LIGHT_SHAKE_PAD,
    expect.anything(),
  )
})

it("keeps a house's light off a piece in front, and gives it back once that piece is gone", () => {
  const { light, map, pan } = night()
  const cover = {
    version: 0,
    share: 0.5,
    clearShare: (_: unknown, _x: number, _y: number, radius: number) => (radius ? cover.share : +(cover.share > 0)),
  }
  light.coverWith(cover)
  light.carryLights({ x: 100, y: 300 }, [
    { kind: 'window', x: 0, y: 0 },
    { kind: 'windowGround', x: 0, y: 0 },
    // Only a house's own light: a street lamp's circle goes round what stands in it.
    { kind: 'lampGround', x: 0, y: 0 },
  ])
  let sizes: Record<string, number> = {}
  // The stamp's settings are one object used again for every light.
  map.stamp.mockImplementation((_, kind: string, _x, _y, { scale }: { scale: number }) => (sizes[kind] = scale))
  const drawnWith = (share: number) => {
    sizes = {}
    cover.share = share
    cover.version++
    pan(0)
    return sizes
  }
  expect(drawnWith(0.5)).toEqual({ window: 0.5, windowGround: 1, lampGround: 1 })
  expect(drawnWith(0)).toEqual({ lampGround: 1 })
  expect(drawnWith(1)).toEqual({ window: 1, windowGround: 1, lampGround: 1 })
})
