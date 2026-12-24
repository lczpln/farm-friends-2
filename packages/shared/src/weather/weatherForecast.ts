import type { WorldCell } from '../world'
import { DAY_MS, HOUR_MS } from '../constants/time'
import { nextRng, rngUnit } from './weatherMath'
import { cloneWeatherState, stepWeather } from './stepWeather'
import { WEATHER_CONSTANTS, type WeatherConstants } from './weatherConstants'
import { weatherCalendarOf } from './weatherClock'
import { cellAt, WORLD_COLS } from '../world'
import type { WorldPoint } from '../player/PlayerDoc'
import type { Biome } from '../account/biomes'
import type { WeatherState } from './weatherTypes'

const HOURS_PER_DAY = DAY_MS / HOUR_MS

/** Copies of the sky stepped ahead (my default, #300), the look-ahead of the hourly guesses and the "chance of rain" window. */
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
  /** The whole of tomorrow in Brasília, midnight to midnight, in the same first copy. */
  tomorrow: ForecastDay[]
}

/**
 * Steps `copies` nudged copies of the state `FORECAST_HOURS` ahead, the first one on to the end of tomorrow. A real
 * forecast: a copy that started a little wetter or with a stronger front can rain where the true sky does not, so it
 * can be wrong. Pure: the nudges come from the state's own random generator, which is left untouched.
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
  const tomorrow = Array.from({ length: cellCount }, () => ({ storm: false, frost: false, cloudy: false, rain: false }))
  const firstTomorrow = HOURS_PER_DAY - weatherCalendarOf(fromHour).hour
  const lastTomorrow = firstTomorrow + HOURS_PER_DAY - 1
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
    // Only the first copy tells tomorrow; stopping it at 24 h would hide tomorrow's afternoon from a morning question.
    const horizon = copy === 0 ? Math.max(FORECAST_HOURS, lastTomorrow) : FORECAST_HOURS
    for (let ahead = 1; ahead <= horizon; ahead++) {
      sky = stepWeather(sky, 1, world, weatherCalendarOf(fromHour + ahead), constants)
      if (copy === 0) {
        if (ahead <= FORECAST_HOURS) {
          guessRainMm.push(sky.cells.map((cell) => cell.rainMm))
          guessTemperature.push(sky.cells.map((cell) => cell.T))
        }
        if (ahead >= firstTomorrow && ahead <= lastTomorrow)
          sky.cells.forEach((cell, index) => {
            const day = tomorrow[index]!
            day.storm ||= cell.storm && cell.rainMm >= FORECAST_RAIN_MM
            day.frost ||= cell.frost
            day.cloudy ||= cell.cc >= 0.6
            day.rain ||= cell.rainMm >= FORECAST_RAIN_MM
          })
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
  return { fromHour, rainChance: rainyHours.map((count) => count / copies), guessRainMm, guessTemperature, tomorrow }
}

interface ForecastDay {
  storm: boolean
  frost: boolean
  rain: boolean
  cloudy: boolean
}

/**
 * Tio reads tomorrow over this farm, never the weather now over the village. Every line says so ("amanhã", "na sua
 * fazenda"): heard in a rainy village, a line without them reads as wrong.
 */
export function forecastForFarm(forecast: WeatherForecast | undefined, point: WorldPoint, biome: Biome) {
  const cell = cellAt(point)
  const day = cell && forecast?.tomorrow[cell.y * WORLD_COLS + cell.x]
  if (!day) return 'Ainda tô assuntando o céu. Toma um café e pergunta de novo, sô.'
  if (day.frost && biome === 'serra') return 'Amanhã vai gear na sua fazenda. Protege a horta, que o frio vem bravo!'
  if (day.storm) return 'Amanhã cai um toró na sua fazenda! Amarra até o chapéu, {sobrinho}!'
  if (day.rain) return 'Amanhã chove na sua fazenda. O joelho avisou, e ele quase não erra.'
  if (day.cloudy) return 'Amanhã nubla na sua fazenda, mas acho que não chove. Bom de carpir!'
  return 'Amanhã é sol de rachar na sua fazenda. Rega cedo e bota chapéu, uai!'
}
