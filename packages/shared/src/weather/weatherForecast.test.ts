import { expect, it } from 'vitest'
import { WORLD_CELLS, cellCentre } from '../world'
import { createWeatherState } from './stepWeather'
import { forecastWeather, forecastForFarm, FORECAST_RAIN_MM } from './weatherForecast'

it('Tio reads tomorrow from the retained copy over the farm, with a frost warning only in the Serra', () => {
  const forecast = forecastWeather(createWeatherState(WORLD_CELLS, 7), 12, WORLD_CELLS, undefined, 2)
  const point = cellCentre({ x: 0, y: 0 })
  const day = forecast.tomorrow[0]!
  expect(day.rain).toBe(forecast.guessRainMm.slice(11).some((hour) => hour[0]! >= FORECAST_RAIN_MM))
  Object.assign(day, { storm: false, frost: true, rain: true, cloudy: true })
  forecast.rainChance[0] = 0
  expect(forecastForFarm(forecast, point, 'serra')).toContain('Vai gear')
  expect(forecastForFarm(forecast, point, 'campo')).toContain('Amanhã chove')
  day.storm = true
  expect(forecastForFarm(forecast, point, 'rio')).toContain('Tempestade')
  day.storm = day.rain = false
  expect(forecastForFarm(forecast, point, 'mata')).toContain('Vai nublar')
  day.cloudy = false
  expect(forecastForFarm(forecast, point, 'campo')).toContain('sol de rachar')
})
