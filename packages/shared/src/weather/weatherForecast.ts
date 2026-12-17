import type { WorldCell } from '../world'
import { nextRng, rngUnit } from './weatherMath'
import { cloneWeatherState, stepWeather } from './stepWeather'
import { WEATHER_CONSTANTS, type WeatherConstants } from './weatherConstants'
import { weatherCalendarOf } from './weatherClock'
import type { WeatherState } from './weatherTypes'

/** Copies of the sky stepped ahead (my default, #300), the look-ahead and the "chance of rain" window. */
export const FORECAST_COPIES = 8
export const FORECAST_HOURS = 24
export const FORECAST_RAIN_WINDOW_HOURS = 6
/** The least rain in an hour that counts as rain for the forecast (mm). */
export const FORECAST_RAIN_MM = 0.1
/** How far one copy's start is nudged: its humidity (share) and its fronts' strength (share). */
export const FORECAST_HUMIDITY_NUDGE = 0.05
export const FORECAST_FRONT_NUDGE = 0.3

/** What the forecast tells for every cell. */
export interface WeatherForecast {
  /** The game hour the forecast starts after. */
  fromHour: number
  /** Per cell, the share (0 to 1) of copies with rain in the next 6 hours: the "chance de chuva". */
  rainChance: number[]
  /** One copy's next day, per hour ahead: rain (mm) of every cell. Tio Cedinho's guess, and it can be wrong. */
  guessRainMm: number[][]
  /** The same copy's temperature (°C) per hour ahead. */
  guessTemperature: number[][]
}

/**
 * Steps `copies` nudged copies of the state `FORECAST_HOURS` ahead. A real forecast: a copy that started a little
 * wetter or with a stronger front can rain where the true sky does not, so it can be wrong. Pure: the nudges come from
 * the state's own random generator, which is left untouched.
 */
export function forecastWeather(
  state: WeatherState,
  fromHour: number,
  world: readonly WorldCell[],
  constants: WeatherConstants = WEATHER_CONSTANTS,
  copies = FORECAST_COPIES,
): WeatherForecast {
  let seed = state.rng
  const draw = (): number => {
    seed = nextRng(seed)
    return rngUnit(seed) * 2 - 1
  }
  const cellCount = state.cells.length
  const rainyHours = new Array<number>(cellCount).fill(0)
  const guessRainMm: number[][] = []
  const guessTemperature: number[][] = []

  for (let copy = 0; copy < copies; copy++) {
    let sky = cloneWeatherState(state)
    sky.rng = nextRng(state.rng + copy + 1)
    const humidityScale = 1 + FORECAST_HUMIDITY_NUDGE * draw()
    for (const cell of sky.cells) {
      cell.q *= humidityScale
      cell.qu *= humidityScale
    }
    for (const front of sky.fronts) front.s0 *= 1 + FORECAST_FRONT_NUDGE * draw()
    const rainedInWindow = new Array<boolean>(cellCount).fill(false)
    for (let ahead = 1; ahead <= FORECAST_HOURS; ahead++) {
      sky = stepWeather(sky, 1, world, weatherCalendarOf(fromHour + ahead), constants)
      if (copy === 0) {
        guessRainMm.push(sky.cells.map((cell) => cell.rainMm))
        guessTemperature.push(sky.cells.map((cell) => cell.T))
      }
      if (ahead <= FORECAST_RAIN_WINDOW_HOURS) {
        sky.cells.forEach((cell, index) => {
          if (cell.rainMm >= FORECAST_RAIN_MM) rainedInWindow[index] = true
        })
      }
    }
    rainedInWindow.forEach((rained, index) => {
      if (rained) rainyHours[index] = (rainyHours[index] ?? 0) + 1
    })
  }
  return { fromHour, rainChance: rainyHours.map((count) => count / copies), guessRainMm, guessTemperature }
}
