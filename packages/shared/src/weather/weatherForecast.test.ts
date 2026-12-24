import { afterEach, expect, it, vi } from 'vitest'
import { WORLD_CELLS, cellCentre } from '../world'
import { createWeatherState } from './stepWeather'
import { forecastWeather, forecastForFarm } from './weatherForecast'
import type * as StepWeatherModule from './stepWeather'
import type { WeatherCalendar } from './weatherTypes'

type StepWeather = typeof StepWeatherModule

/** When set, the only hour it rains, everywhere: the forecast's reach is then exact, whatever the sky does. */
const sky = vi.hoisted(() => ({ onlyRain: undefined as { day: number; hour: number } | undefined }))

vi.mock('./stepWeather', async (importActual) => {
  const actual = await importActual<StepWeather>()
  const stepWeather: typeof actual.stepWeather = (state, hours, world, calendar: WeatherCalendar, constants) => {
    const { onlyRain } = sky
    if (!onlyRain) return actual.stepWeather(state, hours, world, calendar, constants)
    const rainMm = calendar.day === onlyRain.day && calendar.hour === onlyRain.hour ? 1 : 0
    return { ...state, cells: state.cells.map((cell) => ({ ...cell, rainMm })) }
  }
  return { ...actual, stepWeather }
})

afterEach(() => {
  sky.onlyRain = undefined
})

it('Tio reads tomorrow from the retained copy over the farm, with a frost warning only in the Serra', () => {
  const forecast = forecastWeather(createWeatherState(WORLD_CELLS, 7), 12, WORLD_CELLS, undefined, 2)
  const point = cellCentre({ x: 0, y: 0 })
  const day = forecast.tomorrow[0]!
  Object.assign(day, { storm: false, frost: true, rain: true, cloudy: true })
  forecast.rainChance[0] = 0
  expect(forecastForFarm(forecast, point, 'serra')).toContain('vai gear')
  expect(forecastForFarm(forecast, point, 'campo')).toContain('Amanhã chove')
  day.storm = true
  expect(forecastForFarm(forecast, point, 'rio')).toContain('tempestade')
  day.storm = day.rain = false
  expect(forecastForFarm(forecast, point, 'mata')).toContain('vai nublar')
  day.cloudy = false
  expect(forecastForFarm(forecast, point, 'campo')).toContain('sol de rachar')
})

it.each([0, 5, 10, 18, 23])('sees the whole of tomorrow, and only tomorrow, when asked at %i h', (askedAt) => {
  const state = createWeatherState(WORLD_CELLS, 7)
  const saysRain = (day: number, hour: number): boolean => {
    sky.onlyRain = { day, hour }
    return forecastWeather(state, askedAt, WORLD_CELLS, undefined, 1).tomorrow[0]!.rain
  }
  expect(saysRain(0, 23)).toBe(false)
  expect(saysRain(1, 0)).toBe(true)
  expect(saysRain(1, 15)).toBe(true)
  expect(saysRain(1, 23)).toBe(true)
  expect(saysRain(2, 0)).toBe(false)
})
