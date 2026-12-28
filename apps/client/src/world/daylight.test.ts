import { describe, expect, it } from 'vitest'
import { DECORATION, type DecorationEffect } from '@ff2/shared'
import {
  DARK_NIGHT,
  DAYLIGHT_KEYS,
  DIMMEST_MOONLIGHT,
  DAYLIGHT_NEUTRAL,
  LIGHT_LOOK,
  MOONLIT_NIGHT,
  PIECE_LIGHTS,
} from '../constants/lighting'
import { SKY_LIGHT_KEYS } from '../constants/lighting'
import { LAMP_LIGHTS } from '../constants/pieceLighting'
import {
  brazilMinuteOfDay,
  daylightAt,
  flickerAt,
  lightMapColour,
  mixColour,
  moonlightOf,
  parseLightHour,
  parseMoon,
  skyLightAt,
  stormyColour,
} from './daylight'

const hour = (h: number, m = 0) => h * 60 + m
const brightness = (colour: number) => ((colour >> 16) & 0xff) + ((colour >> 8) & 0xff) + (colour & 0xff)
const red = (colour: number) => (colour >> 16) & 0xff
const blue = (colour: number) => colour & 0xff

describe('daylight ramp', () => {
  it('keeps its keys in order of minute within one day', () => {
    for (let i = 1; i < DAYLIGHT_KEYS.length; i++)
      expect(DAYLIGHT_KEYS[i]!.minute).toBeGreaterThan(DAYLIGHT_KEYS[i - 1]!.minute)
    expect(DAYLIGHT_KEYS.at(-1)!.minute).toBeLessThan(24 * 60)
  })

  it('leaves the art untouched at midday, with the night lights off', () => {
    expect(daylightAt(hour(12))).toEqual({ colour: DAYLIGHT_NEUTRAL, lights: 0, glow: 0 })
  })

  it('is dark blue at night, with the lights full on', () => {
    for (const minute of [hour(22), hour(0), hour(3)]) {
      const light = daylightAt(minute)
      expect(light).toEqual({ ...DARK_NIGHT, lights: 1 })
      expect(blue(light.colour)).toBeGreaterThan(red(light.colour))
      expect(blue(light.glow)).toBeGreaterThan(red(light.glow))
    }
  })

  it('is as bright as its moon at night, and the same under any moon by day', () => {
    const under = (minute: number, moonlight: number) => daylightAt(minute, undefined, undefined, moonlight)
    expect(under(hour(22), 1)).toEqual({ ...MOONLIT_NIGHT, lights: 1 })
    expect(brightness(under(hour(22), 0.5).colour)).toBeGreaterThan(brightness(under(hour(22), 0.2).colour))
    for (const minute of [hour(6, 30), hour(12), hour(17, 30), hour(19)])
      expect(under(minute, 1)).toEqual(under(minute, 0))
  })

  it('is lit by the lit part of the moon, and darker behind clouds whatever its phase', () => {
    expect(moonlightOf(1)).toBe(1)
    expect(moonlightOf(0)).toBeGreaterThan(0)
    for (const lit of [0, 0.5, 1]) {
      expect(moonlightOf(lit, 0.5)).toBeLessThan(moonlightOf(lit))
      expect(moonlightOf(lit, 1)).toBe(DIMMEST_MOONLIGHT)
    }
  })

  it('warms the morning peach and the late afternoon orange (more red than blue), glowing only in the afternoon', () => {
    for (const minute of [hour(7), hour(17, 30)]) {
      const { colour } = daylightAt(minute)
      // A light wash (critic: about a fifth), never a sepia filter.
      expect(red(colour)).toBeGreaterThan(blue(colour) + 20)
      expect(blue(colour)).toBeGreaterThan(0xc0)
    }
    // An added warm glow turns morning grass mustard (critic step 3 round 1): almost none then.
    expect(red(daylightAt(hour(7)).glow)).toBeLessThan(8)
    const afternoon = daylightAt(hour(17, 30)).glow
    expect(red(afternoon)).toBeGreaterThan(blue(afternoon))
  })

  it('makes dusk more colourful than the late afternoon, not grey', () => {
    const saturation = (colour: number) => Math.max(red(colour), blue(colour)) - ((colour >> 8) & 0xff)
    expect(saturation(daylightAt(hour(18, 45)).colour)).toBeGreaterThan(saturation(daylightAt(hour(17, 30)).colour))
  })

  it('glides between keys instead of stepping, and wraps at midnight', () => {
    const dusk = daylightAt(hour(19))
    expect(brightness(dusk.colour)).toBeLessThan(brightness(daylightAt(hour(18, 30)).colour))
    expect(brightness(dusk.colour)).toBeGreaterThan(brightness(DARK_NIGHT.colour))
    expect(dusk.lights).toBeGreaterThan(0.7)
    expect(dusk.lights).toBeLessThan(1)
    expect(daylightAt(hour(24) + 30)).toEqual(daylightAt(30))
  })

  it('reads the Brasília minute of the day from an instant (UTC-3)', () => {
    expect(brazilMinuteOfDay(Date.UTC(2026, 11, 9, 23, 30))).toBe(hour(20, 30))
    expect(brazilMinuteOfDay(Date.UTC(2026, 11, 10, 2, 0, 30))).toBeCloseTo(hour(23) + 0.5)
  })
})

describe('light map', () => {
  it('writes a light at half strength, leaving room for one up to twice as bright', () => {
    expect(lightMapColour(0xff8000)).toBe(0x804000)
    expect(lightMapColour(0x804020, 0xff0000)).toBe(0x802010)
    expect(lightMapColour(0xffffff, 0xffffff)).toBe(0xffffff)
  })

  it('takes a storm over the golden hour, and the night over a storm', () => {
    expect(stormyColour(0xffb060, 0x7482a6, 0)).toBe(0xffb060)
    expect(stormyColour(0xffb060, 0x7482a6, 1)).toBe(0x748260)
    expect(stormyColour(0x2c306c, 0x7482a6, 1)).toBe(0x2c306c)
  })
})

describe('screen sky ramp', () => {
  const red = (colour: number) => (colour >> 16) & 0xff
  const blue = (colour: number) => colour & 0xff

  it('keeps its keys in order and leaves the sky untouched at midday', () => {
    const minutes = SKY_LIGHT_KEYS.map((key) => key.minute)
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b))
    expect(skyLightAt(12 * 60)).toEqual({ top: 0xffffff, horizon: 0xffffff })
  })

  it('warms the horizon over the top at sunset, and is blue at night', () => {
    const dusk = skyLightAt(17 * 60 + 30)
    expect(red(dusk.horizon) - blue(dusk.horizon)).toBeGreaterThan(red(dusk.top) - blue(dusk.top))
    const night = skyLightAt(23 * 60)
    expect(blue(night.top)).toBeGreaterThan(red(night.top))
  })
})

describe('light helpers', () => {
  it('mixes colours channel by channel', () => {
    expect(mixColour(0x000000, 0xffffff, 0.5)).toBe(0x808080)
    expect(mixColour(0xff0000, 0x0000ff, 0)).toBe(0xff0000)
    expect(mixColour(0xff0000, 0x0000ff, 1)).toBe(0x0000ff)
  })

  it('parses the debug hour', () => {
    expect(parseLightHour('21')).toBe(hour(21))
    expect(parseLightHour('6:30')).toBe(hour(6, 30))
    expect(parseLightHour('25')).toBeUndefined()
    expect(parseLightHour('noite')).toBeUndefined()
    expect(parseLightHour(null)).toBeUndefined()
    expect(parseMoon('cheia')?.lit).toBe(1)
    expect(parseMoon('queijo')).toBeUndefined()
  })

  it('keeps steady lights steady and flames within their flicker', () => {
    expect(flickerAt(1234, 0, 0.3)).toBe(1)
    for (let t = 0; t < 5000; t += 37) {
      const factor = flickerAt(t, 0.1, 0.4)
      expect(factor).toBeGreaterThanOrEqual(0.9)
      expect(factor).toBeLessThanOrEqual(1.1)
    }
  })

  it('gives every piece light a known look', () => {
    for (const lights of Object.values(PIECE_LIGHTS))
      for (const light of lights) expect(LIGHT_LOOK[light.kind]).toBeDefined()
  })

  it('gives a light to every decoration sold as one that shines at night', () => {
    const shining = DECORATION.filter(({ effects }) => (effects as readonly DecorationEffect[]).includes('luz'))
    for (const { id } of shining) expect(PIECE_LIGHTS[id], id).toBeDefined()
  })

  it('lights nearby pieces with one flickering bonfire flame and casts a wider, steadier pool below', () => {
    const lights = PIECE_LIGHTS.fogueira ?? []
    const flames = lights.filter(({ kind }) => LAMP_LIGHTS[kind])
    expect(flames).toHaveLength(1)
    const flame = flames[0]!
    expect(LIGHT_LOOK[flame.kind].flicker).toBeGreaterThan(0)
    expect(flame.y).toBeLessThan(0)
    const pool = lights.find(({ y }) => y >= 0)
    expect(pool).toBeDefined()
    expect(LIGHT_LOOK[pool!.kind].radiusX).toBeGreaterThan(LIGHT_LOOK[flame.kind].radiusX)
    expect(LIGHT_LOOK[pool!.kind].flicker).toBeLessThan(LIGHT_LOOK[flame.kind].flicker)
  })
})
