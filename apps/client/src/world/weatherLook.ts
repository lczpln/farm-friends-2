import { isThunderstorm, WORLD_CELL_KM, type SkyReading } from '@ff2/shared'
import {
  CLOUD_LIGHT,
  DEW,
  FOG,
  FROST,
  RAIN_DROPS,
  RAIN_RATE,
  WEATHER_KIND,
  WIND_SWAY,
  type WeatherKind,
} from '../constants/weather'

/** A rectangle of the world in view (a camera's worldView). */
export interface ViewRect {
  x: number
  y: number
  width: number
  height: number
}

/** How far a sky takes the light, 0..1 each: `cloud` to the clouds' grey (CLOUD_LIGHT), `storm` to a storm's own (STORM_LIGHT). */
export interface SkyShade {
  cloud: number
  storm: number
}

/** Rain bands: 0 light, 1 medium, 2 heavy. */
export type RainBand = 0 | 1 | 2

/** How the sky reads in words (#306 names the same kinds): the first that holds of storm, rain, frost, fog, cloud. */
export function weatherKindOf(sky: SkyReading): WeatherKind {
  if (isThunderstorm(sky)) return 'tempestade'
  if (sky.rainMm >= WEATHER_KIND.rainFromMm) return 'chuva'
  if (sky.frost >= WEATHER_KIND.frostShare) return 'geada'
  if (sky.fog >= WEATHER_KIND.fogShare) return 'neblina'
  if (sky.cloud >= WEATHER_KIND.cloudyFrom) return 'nublado'
  if (sky.cloud >= WEATHER_KIND.fewCloudsFrom) return 'poucas-nuvens'
  return 'limpo'
}

/** The wind's speed in km/h (the sky's wind is in world cells per hour). */
export function windKmh(sky: SkyReading): number {
  return Math.hypot(sky.windU, sky.windV) * WORLD_CELL_KM
}

/**
 * The wind's direction on the iso screen, as a unit vector (x right, y down): the world's east (u) runs down-right and
 * south (v) down-left on the iso map, so wind east drifts things right and down. A calm sky points nowhere.
 */
export function windOnScreen(sky: SkyReading): { x: number; y: number } {
  const x = sky.windU - sky.windV
  const y = (sky.windU + sky.windV) / 2
  const length = Math.hypot(x, y)
  return length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length }
}

export function rainBandOf(rainMm: number): RainBand {
  if (rainMm >= RAIN_RATE.heavy) return 2
  if (rainMm >= RAIN_RATE.medium) return 1
  return 0
}

/** Raindrops on screen for a rain rate: none under the rain line, then from `min` up to `max` at `fullAtMm`. */
export function dropCountOf(rainMm: number): number {
  if (rainMm < WEATHER_KIND.rainFromMm) return 0
  const share = Math.min(1, rainMm / RAIN_DROPS.fullAtMm)
  return Math.round(RAIN_DROPS.min + (RAIN_DROPS.max - RAIN_DROPS.min) * share)
}

/**
 * The share of the fireflies out in the rain, by the drops on screen: all of them in the dry, fewer as a drizzle grows,
 * none from medium rain on (Lucas 2026-12-26: as in nature, where heavy rain stops their flashing and mist does not).
 */
export function firefliesOutIn(drops: number): number {
  const goneAt = dropCountOf(RAIN_RATE.medium)
  return Math.max(0, Math.min(1, (goneAt - drops) / (goneAt - RAIN_DROPS.min)))
}

/** How far the hour's light goes to the cloud grey (0 clear, up to CLOUD_LIGHT.storm in a storm). */
export function cloudDimOf(sky: SkyReading): number {
  const kind = weatherKindOf(sky)
  const ceiling = kind === 'tempestade' ? CLOUD_LIGHT.storm : kind === 'chuva' ? CLOUD_LIGHT.rain : CLOUD_LIGHT.cloud
  return Math.min(1, sky.cloud) * ceiling
}

/** How far a sky takes the light into a storm's own: all the way in a storm, else not at all. */
export function stormShadeOf(sky: SkyReading): number {
  return Number(weatherKindOf(sky) === 'tempestade')
}

/** Sway speed of grass and crowns for the wind: 1 in calm air, up to WIND_SWAY.fullSpeed, more in a storm. */
export function swaySpeedOf(kmh: number, storm: boolean): number {
  const share = Math.min(1, Math.max(0, (kmh - WIND_SWAY.calmKmh) / (WIND_SWAY.fullKmh - WIND_SWAY.calmKmh)))
  const top = storm ? WIND_SWAY.stormSpeed : WIND_SWAY.fullSpeed
  return 1 + (top - 1) * share
}

/** How often leaves fall for the wind: 1 in calm air, up to WIND_SWAY.fullLeaves times as often. */
export function leafRateOf(kmh: number): number {
  const share = Math.min(1, Math.max(0, (kmh - WIND_SWAY.calmKmh) / (WIND_SWAY.fullKmh - WIND_SWAY.calmKmh)))
  return 1 + (WIND_SWAY.fullLeaves - 1) * share
}

/** 1 until `full`, then down to 0 at `gone` (Brasília minutes): a morning thing going away. */
function morningShare(minute: number, full: number, gone: number): number {
  if (minute <= full) return 1
  if (minute >= gone) return 0
  return 1 - (minute - full) / (gone - full)
}

/** Fog's strength at a minute (0..1): only from midnight to mid-morning, full until FOG.fullUntil. */
export function fogShareAt(fog: number, minute: number): number {
  return fog * morningShare(minute, FOG.fullUntil, FOG.goneAt)
}

/** The rime's strength at a minute: a frost morning's rime melts from FROST.meltFrom and is gone by FROST.meltUntil. */
export function frostShareAt(frost: number, minute: number): number {
  return frost * morningShare(minute, FROST.meltFrom, FROST.meltUntil)
}

/** Dew's glint at a minute: comes up before dawn, full from DEW.fullFrom, gone at DEW.until. */
export function dewShareAt(dew: number, minute: number): number {
  if (minute < DEW.from || minute >= DEW.until) return 0
  if (minute < DEW.fullFrom) return (dew * (minute - DEW.from)) / (DEW.fullFrom - DEW.from)
  return dew
}

/**
 * When each cell turns wet as the rain reaches the farm (#304): every cell once, in a shuffled order, spread evenly
 * over `spanMs`, so the plots darken one by one and never all at once. `random` gives numbers in [0, 1).
 */
export function wetSweepOf<Cell>(
  cells: readonly Cell[],
  spanMs: number,
  random: () => number,
): { cell: Cell; delayMs: number }[] {
  const order = [...cells]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j]!, order[i]!]
  }
  const step = order.length > 1 ? spanMs / (order.length - 1) : 0
  return order.map((cell, i) => ({ cell, delayMs: Math.round(i * step) }))
}

/** A fog band's share of its alpha at a point of the view: FOG.centreShare at the middle, all of it at the edges. */
export function fogEdgeShare(x: number, y: number, view: ViewRect): number {
  const halfWidth = view.width / 2
  const halfHeight = view.height / 2
  if (halfWidth <= 0 || halfHeight <= 0) return 1
  const dx = (x - (view.x + halfWidth)) / halfWidth
  const dy = (y - (view.y + halfHeight)) / halfHeight
  const edge = Math.min(1, Math.hypot(dx, dy))
  return FOG.centreShare + (1 - FOG.centreShare) * edge
}

/** How open the air is (0..1): no fog or frost (`haze`) and no cloud over the light. Sun motes and fireflies need it
 * (critic r1/r2: no gold specks in the fog or over the rime). */
export function clearAirOf(haze: number, cloudDim: number): number {
  const cloudShare = Math.min(1, cloudDim / CLOUD_LIGHT.storm)
  return Math.max(0, (1 - haze) * (1 - cloudShare))
}

/** A cell's own stable die (0..1) from its place; `salt` gives another die for the same cell. */
export function cellDice(u: number, v: number, salt: number): number {
  const h = Math.sin(u * 127.1 + v * 311.7 + salt * 74.7) * 43758.5453
  return h - Math.floor(h)
}

/** Smooth value noise (0..1) over cells, in patches FROST.patchCells wide, the same every frost. */
export function frostPatchAt(u: number, v: number): number {
  const x = u / FROST.patchCells
  const y = v / FROST.patchCells
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const sx = smoothStep(x - x0)
  const sy = smoothStep(y - y0)
  const top = lerp(cellDice(x0, y0, PATCH_SALT), cellDice(x0 + 1, y0, PATCH_SALT), sx)
  const bottom = lerp(cellDice(x0, y0 + 1, PATCH_SALT), cellDice(x0 + 1, y0 + 1, PATCH_SALT), sx)
  return lerp(top, bottom, sy)
}

/**
 * A rime cell's opacity share at a frost share (frostShareAt): cells under FROST.patchFrom never frost; the rest are
 * full while the frost is, and melt in turn, the least frosty first, each over FROST.meltSpan of the melt.
 */
export function rimeShareOf(frostiness: number, frost: number): number {
  if (frostiness < FROST.patchFrom || frost <= 0) return 0
  const lasting = Math.min(1, (frostiness - FROST.patchFrom) / (1 - FROST.patchFrom))
  const goneAt = (1 - lasting) * (1 - FROST.meltSpan)
  return Math.max(0, Math.min(1, (frost - goneAt) / FROST.meltSpan))
}

const PATCH_SALT = 9
const smoothStep = (t: number): number => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/** The existing strip turns the +u arrow around the vertical axis by 30° per frame, starting at 30°. */
export function vaneFrame(sky: Pick<SkyReading, 'windU' | 'windV'>) {
  const turn = Math.round((Math.atan2(-sky.windV, sky.windU) * 6) / Math.PI)
  return (turn + 11) % 12
}
