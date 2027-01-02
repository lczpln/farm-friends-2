import type { WorldPoint } from '../player/PlayerDoc'
import { WORLD_CELL_KM, WORLD_COLS, WORLD_ROWS } from '../world'
import { saturation } from './weatherMath'
import type { WeatherHour } from './weatherHistory'
import type { WeatherCell, WeatherState } from './weatherTypes'

/** The sky at one point: smooth over the map, so close farms see the same rain. */
export interface SkyReading {
  /** Rain rate in mm/h (blended). */
  rainMm: number
  /** Share of the cloud loaded, 0 to 1. */
  cloud: number
  /** Ground temperature in °C. */
  temperature: number
  /** Relative humidity, 0 to 1. */
  humidity: number
  /** Wind, cells per hour (east, south). */
  windU: number
  windV: number
  /** Fog 0 to 1. */
  fog: number
  /** A storm (condensation rain) over the point, 0 to 1. */
  storm: number
  /** Dew and frost this hour, 0 to 1 (`FROST_SHARE`). */
  dew: number
  frost: number
}

/** From this frost share a place counts as frosted: the HUD's icon shows it and Tia Lurdinha speaks of it. */
export const FROST_SHARE = 0.5
/** Threshold shared by the weather badge and fishing. */
export const VISIBLE_RAIN_MM = 0.2
const STORM_SHARE = 0.5

/** Thunder and lightning require both visible rain and storm coverage. */
export function isThunderstorm(sky: Pick<SkyReading, 'rainMm' | 'storm'>): boolean {
  return sky.rainMm >= VISIBLE_RAIN_MM && sky.storm >= STORM_SHARE
}

/** From this fog on a place counts as foggy: the HUD's icon shows it and Danilo writes of it. */
export const FOG_SHARE = 0.5

function indexAtGrid(x: number, y: number): number {
  const cx = Math.max(0, Math.min(WORLD_COLS - 1, x))
  const cy = Math.max(0, Math.min(WORLD_ROWS - 1, y))
  return cy * WORLD_COLS + cx
}

function humidityOf(cell: WeatherCell): number {
  return Math.min(1, cell.q / saturation(cell.T))
}

/** The 4 cells nearest to a world point (km), by index, and how much each weighs there (bilinear). */
function cellsAround(point: WorldPoint): readonly (readonly [index: number, weight: number])[] {
  const gx = Math.max(0, Math.min(WORLD_COLS - 1, point.x / WORLD_CELL_KM - 0.5))
  const gy = Math.max(0, Math.min(WORLD_ROWS - 1, point.y / WORLD_CELL_KM - 0.5))
  const x0 = Math.floor(gx)
  const y0 = Math.floor(gy)
  const fx = gx - x0
  const fy = gy - y0
  return [
    [indexAtGrid(x0, y0), (1 - fx) * (1 - fy)],
    [indexAtGrid(x0 + 1, y0), fx * (1 - fy)],
    [indexAtGrid(x0, y0 + 1), (1 - fx) * fy],
    [indexAtGrid(x0 + 1, y0 + 1), fx * fy],
  ]
}

/** What the sky at a point was in an hour of the history: the same reading as `weatherAt` gave then. */
export function skyOfHour(row: WeatherHour, point: WorldPoint): Pick<SkyReading, 'temperature' | 'rainMm'> {
  const reading = { temperature: 0, rainMm: 0 }
  for (const [index, weight] of cellsAround(point)) {
    reading.temperature += (row.temperature[index] ?? 0) * weight
    reading.rainMm += (row.rainMm[index] ?? 0) * weight
  }
  return reading
}

/**
 * The sky at a world point (km): the 4 nearest cell centres blended by distance, so rain has no hard
 * edge at a cell line. At a cell's centre it equals that cell; off the grid it takes the edge cell.
 */
export function weatherAt(state: WeatherState, point: WorldPoint): SkyReading {
  const reading: SkyReading = {
    rainMm: 0,
    cloud: 0,
    temperature: 0,
    humidity: 0,
    windU: 0,
    windV: 0,
    fog: 0,
    storm: 0,
    dew: 0,
    frost: 0,
  }
  for (const [index, weight] of cellsAround(point)) {
    const cell = state.cells[index] as WeatherCell
    reading.rainMm += cell.rainMm * weight
    reading.cloud += cell.cc * weight
    reading.temperature += cell.T * weight
    reading.humidity += humidityOf(cell) * weight
    reading.windU += cell.u * weight
    reading.windV += cell.v * weight
    reading.fog += (cell.fog ? 1 : 0) * weight
    reading.storm += (cell.storm ? 1 : 0) * weight
    reading.dew += (cell.dew ? 1 : 0) * weight
    reading.frost += (cell.frost ? 1 : 0) * weight
  }
  return reading
}

/** What a room tells its players about the sky (#300): the reading at the room's point and the game hour it is from. */
export interface SkyMessage {
  hour: number
  sky: SkyReading
}
