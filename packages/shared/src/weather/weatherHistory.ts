import { WORLD_COLS, WORLD_ROWS } from '../world'
import type { WeatherState } from './weatherTypes'

/** The history keeps 60 days (my default, #300). */
export const WEATHER_HISTORY_DAYS = 60
export const WEATHER_HISTORY_HOURS = WEATHER_HISTORY_DAYS * 24

/** What the history keeps of one cell for one hour (read by the soil, #302, and the crops, #303). */
export interface CellHour {
  temperature: number
  /** Relative humidity 0 to 1. */
  humidity: number
  rainMm: number
  cloud: number
  /** Wind speed, cells per hour. */
  wind: number
  /** Wind toward east and south, cells per hour (#305: where a storm throws a tree); 0 in rows older than them. */
  windU: number
  windV: number
  dew: boolean
  frost: boolean
  storm: boolean
}

const CELL_COUNT = WORLD_COLS * WORLD_ROWS

/** One game hour of the whole grid, as flat arrays by cell (index = y * WORLD_COLS + x), ready to store as one row. */
export interface WeatherHour {
  hour: number
  temperature: number[]
  humidity: number[]
  rainMm: number[]
  cloud: number[]
  wind: number[]
  /** Wind toward east and south (#305); missing in rows written before them. */
  windU?: number[]
  windV?: number[]
  /** 1 where it happened. */
  dew: number[]
  frost: number[]
  storm: number[]
}

const round = (value: number, digits: number): number => {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

/** Takes the hour's record from the state just stepped to `hour`. */
export function recordWeatherHour(state: WeatherState, hour: number, saturate: (T: number) => number): WeatherHour {
  const row: WeatherHour = {
    hour,
    temperature: [],
    humidity: [],
    rainMm: [],
    cloud: [],
    wind: [],
    windU: [],
    windV: [],
    dew: [],
    frost: [],
    storm: [],
  }
  for (const cell of state.cells) {
    row.temperature.push(round(cell.T, 2))
    row.humidity.push(round(Math.min(1, cell.q / saturate(cell.T)), 3))
    row.rainMm.push(round(cell.rainMm, 3))
    row.cloud.push(round(cell.cc, 3))
    row.wind.push(round(Math.hypot(cell.u, cell.v), 3))
    row.windU!.push(round(cell.u, 3))
    row.windV!.push(round(cell.v, 3))
    row.dew.push(cell.dew ? 1 : 0)
    row.frost.push(cell.frost ? 1 : 0)
    row.storm.push(cell.storm ? 1 : 0)
  }
  return row
}

/** One cell's hour out of a stored row. */
export function cellHour(row: WeatherHour, cellIndex: number): CellHour | undefined {
  if (cellIndex < 0 || cellIndex >= CELL_COUNT) return undefined
  return {
    temperature: row.temperature[cellIndex] ?? 0,
    humidity: row.humidity[cellIndex] ?? 0,
    rainMm: row.rainMm[cellIndex] ?? 0,
    cloud: row.cloud[cellIndex] ?? 0,
    wind: row.wind[cellIndex] ?? 0,
    windU: row.windU?.[cellIndex] ?? 0,
    windV: row.windV?.[cellIndex] ?? 0,
    dew: row.dew[cellIndex] === 1,
    frost: row.frost[cellIndex] === 1,
    storm: row.storm[cellIndex] === 1,
  }
}
