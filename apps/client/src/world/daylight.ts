import { brazilClock, MOON_PHASES, moonInPhase, type BrazilClock, type Moon } from '@ff2/shared'
import {
  DAYLIGHT_KEYS,
  DIMMEST_MOONLIGHT,
  FLICKER_HZ,
  LIGHT_MAP_SHARE,
  SKY_LIGHT_KEYS,
  STARLIGHT,
  type DaylightKey,
  type SkyLightKey,
} from '../constants/lighting'

const MINUTES_PER_DAY = 24 * 60
const CHANNEL_MAX = 0xff

/** The sky's light at one moment: the colour the world is multiplied by and how strongly night lights shine. */
export interface Daylight {
  colour: number
  lights: number
  /** How much brighter it makes each channel, 0xRRGGBB (0 = none, 0xff = twice as bright). */
  glow: number
}

/** Minutes past Brasília midnight at an instant, with the seconds as a fraction (the ramp glides, never steps). */
export function brazilMinuteOfDay(epochMs: number, clock: BrazilClock = { day: 0, hour: 0, minute: 0 }): number {
  const { hour, minute } = brazilClock(epochMs, clock)
  const seconds = (((epochMs % 60_000) + 60_000) % 60_000) / 60_000
  return hour * 60 + minute + seconds
}

/** Blends two 0xRRGGBB colours channel by channel; t = 0 gives `from`, 1 gives `to`. */
export function mixColour(from: number, to: number, t: number): number {
  let mixed = 0
  for (const shift of [16, 8, 0]) {
    const a = (from >> shift) & CHANNEL_MAX
    const b = (to >> shift) & CHANNEL_MAX
    mixed |= Math.round(a + (b - a) * t) << shift
  }
  return mixed
}

/** What the light map holds for a light of this `colour` made brighter by `glow`: LIGHT_MAP_SHARE of it. */
export function lightMapColour(colour: number, glow = 0): number {
  let written = 0
  for (const shift of [16, 8, 0]) {
    const light = ((colour >> shift) & CHANNEL_MAX) * (1 + ((glow >> shift) & CHANNEL_MAX) / CHANNEL_MAX)
    written |= Math.min(CHANNEL_MAX, Math.round(light * LIGHT_MAP_SHARE)) << shift
  }
  return written
}

/** The hour's light on its way into a storm's (`share` 0..1): the darker of the two wins, channel by channel. */
export function stormyColour(hour: number, storm: number, share: number): number {
  if (share === 0) return hour
  let darker = 0
  for (const shift of [16, 8, 0]) {
    darker |= Math.min((hour >> shift) & CHANNEL_MAX, (storm >> shift) & CHANNEL_MAX) << shift
  }
  return mixColour(hour, darker, share)
}

/** Multiplies two 0xRRGGBB colours channel by channel (a light on a surface). */
export function multiplyColour(a: number, b: number): number {
  let product = 0
  for (const shift of [16, 8, 0]) {
    product |= Math.round((((a >> shift) & CHANNEL_MAX) * ((b >> shift) & CHANNEL_MAX)) / CHANNEL_MAX) << shift
  }
  return product
}

/**
 * The day's light at a minute of the Brasília day (0..1440), read from a ramp of keys in order of minute that wraps
 * at midnight. `moonlight` 0..1 is how much of a full moon's light reaches the ground (moonlightOf). Writes into `out`
 * so the per-frame call allocates nothing.
 */
export function daylightAt(
  minuteOfDay: number,
  keys: readonly DaylightKey[] = DAYLIGHT_KEYS,
  out: Daylight = { colour: 0, lights: 0, glow: 0 },
  moonlight = 0,
): Daylight {
  const { from, to, t } = rampAt(keys, minuteOfDay)
  out.colour = mixColour(underMoon(from, 'colour', moonlight), underMoon(to, 'colour', moonlight), t)
  out.lights = from.lights + (to.lights - from.lights) * t
  out.glow = mixColour(underMoon(from, 'glow', moonlight), underMoon(to, 'glow', moonlight), t)
  return out
}

const underMoon = (key: DaylightKey, part: 'colour' | 'glow', moonlight: number): number =>
  key.moonlit ? mixColour(key[part], key.moonlit[part], moonlight) : key[part]

/**
 * How much moonlight reaches the ground, DIMMEST_MOONLIGHT to 1 (a full moon in a clear sky): `lit` is the lit
 * share of the moon's face, `cover` how much of the sky the clouds hide, 0..1 (Lucas 2026-12-26: rain and clouds still
 * darken the night).
 */
export function moonlightOf(lit: number, cover = 0): number {
  return Math.max(DIMMEST_MOONLIGHT, (STARLIGHT + (1 - STARLIGHT) * lit) * (1 - cover))
}

/** A screen scene's own sky light at one moment: what its sky band is multiplied by, at the top and the horizon. */
export interface SkyLight {
  top: number
  horizon: number
}

/** The sky's light at a minute of the Brasília day (SKY_LIGHT_KEYS), written into `out`. */
export function skyLightAt(
  minuteOfDay: number,
  keys: readonly SkyLightKey[] = SKY_LIGHT_KEYS,
  out: SkyLight = { top: 0, horizon: 0 },
): SkyLight {
  const { from, to, t } = rampAt(keys, minuteOfDay)
  out.top = mixColour(from.top, to.top, t)
  out.horizon = mixColour(from.horizon, to.horizon, t)
  return out
}

/** The two keys of a ramp (in order of minute, wrapping at midnight) around a minute, and how far it is between them. */
function rampAt<Key extends { minute: number }>(
  keys: readonly Key[],
  minuteOfDay: number,
): { from: Key; to: Key; t: number } {
  const minute = ((minuteOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  let after = keys.findIndex((key) => key.minute > minute)
  if (after === -1) after = 0
  const before = (after - 1 + keys.length) % keys.length
  const from = keys[before]!
  const to = keys[after]!
  const span = (to.minute - from.minute + MINUTES_PER_DAY) % MINUTES_PER_DAY || MINUTES_PER_DAY
  return { from, to, t: ((minute - from.minute + MINUTES_PER_DAY) % MINUTES_PER_DAY) / span }
}

/** Parses the debug hour (`21`, `21:30`) into minutes of the day, or undefined when absent or malformed. */
export function parseLightHour(text: string | null): number | undefined {
  const match = text?.match(/^(\d{1,2})(?::(\d{2}))?$/)
  if (!match) return undefined
  const hour = Number(match[1])
  const minute = Number(match[2] ?? 0)
  if (hour > 23 || minute > 59) return undefined
  return hour * 60 + minute
}

/** Parses the debug moon (`cheia`), or undefined when absent or unknown. */
export function parseMoon(text: string | null): Moon | undefined {
  const phase = MOON_PHASES.find((known) => known === text)
  return phase && moonInPhase(phase)
}

/**
 * A flame's strength factor at a time: 1 ± `amount`, two sines mixed so it wavers without a visible loop; `phase`
 * keeps two lanterns from flickering together; `speed` scales FLICKER_HZ (a slow forge, a quick small flame).
 */
export function flickerAt(timeMs: number, amount: number, phase: number, speed = 1): number {
  if (amount === 0) return 1
  const seconds = (timeMs / 1000) * speed
  const [slow, fast] = FLICKER_HZ
  const wave =
    0.6 * Math.sin((seconds * slow + phase) * Math.PI * 2) +
    0.4 * Math.sin((seconds * fast + phase * 1.7) * Math.PI * 2)
  return 1 + amount * wave
}
