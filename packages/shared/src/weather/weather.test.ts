import { describe, expect, it } from 'vitest'
import { WORLD_CELL_KM, WORLD_CELLS, WORLD_COLS, cellCentre } from '../world'
import { PROTOTYPE_CONSTANTS, WEATHER_CONSTANTS } from './weatherConstants'
import { createWeatherState, stepWeather } from './stepWeather'
import { releaseTreeCover, setTreeCover } from './treeCover'
import { weatherAt } from './weatherAt'
import type { WeatherState } from './weatherTypes'

const HOURS_PER_DAY = 24
/** A simulated year takes several seconds. */
const YEAR_TEST_TIMEOUT_MS = 90_000

function run(state: WeatherState, hours: number, from = 0, constants = WEATHER_CONSTANTS): WeatherState {
  let next = state
  for (let t = from; t < from + hours; t++) {
    next = stepWeather(next, 1, WORLD_CELLS, { day: Math.floor(t / HOURS_PER_DAY), hour: t % HOURS_PER_DAY }, constants)
  }
  return next
}

describe('stepWeather', () => {
  it('is pure: the same state and calendar give the same result and the input is untouched', () => {
    const start = run(createWeatherState(WORLD_CELLS, 5), 48)
    const before = JSON.stringify(start)
    const a = stepWeather(start, 1, WORLD_CELLS, { day: 2, hour: 0 })
    const b = stepWeather(start, 1, WORLD_CELLS, { day: 2, hour: 0 })
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(JSON.stringify(start)).toBe(before)
  })

  it('keeps every number finite and humidity positive over 60 days', () => {
    const state = run(createWeatherState(WORLD_CELLS, 3), 60 * HOURS_PER_DAY)
    for (const cell of state.cells) {
      for (const value of [cell.T, cell.q, cell.qu, cell.c, cell.u, cell.v, cell.rainMm]) {
        expect(Number.isFinite(value)).toBe(true)
      }
      expect(cell.q).toBeGreaterThan(0)
      expect(cell.c).toBeGreaterThanOrEqual(0)
    }
  })

  it('has no rain switch: a fresh neutral sky does not rain at hour zero', () => {
    const state = run(createWeatherState(WORLD_CELLS, 3), 1)
    expect(state.cells.every((cell) => cell.rainMm === 0)).toBe(true)
  })

  it('rains somewhere within a summer month by itself', () => {
    const summerStart = 350 * HOURS_PER_DAY
    const state = createWeatherState(WORLD_CELLS, 3)
    let rained = false
    let next = state
    for (let t = 0; t < 30 * HOURS_PER_DAY; t++) {
      const tt = summerStart + t
      next = stepWeather(next, 1, WORLD_CELLS, { day: Math.floor(tt / HOURS_PER_DAY), hour: tt % HOURS_PER_DAY })
      if (next.cells.some((cell) => cell.rainMm > 0)) rained = true
    }
    expect(rained).toBe(true)
  })

  it('differs between the prototype constants and the approved sky', () => {
    const a = run(createWeatherState(WORLD_CELLS, 3), 10 * HOURS_PER_DAY, 0, PROTOTYPE_CONSTANTS)
    const b = run(createWeatherState(WORLD_CELLS, 3), 10 * HOURS_PER_DAY)
    expect(JSON.stringify(a.cells.map((cell) => cell.T))).not.toBe(JSON.stringify(b.cells.map((cell) => cell.T)))
  })
})

describe('tree cover', () => {
  const morro = WORLD_CELLS.filter((cell) => cell.isHill)
  const refs = morro.map((cell) => ({ x: cell.x, y: cell.y }))
  const index = (cell: { x: number; y: number }) => cell.y * WORLD_COLS + cell.x

  it(
    'keeps a held cell at the cover it was given for a year',
    () => {
      let state = createWeatherState(WORLD_CELLS, 3)
      setTreeCover(state, refs, 0.03, { held: true })
      state = run(state, 365 * HOURS_PER_DAY)
      for (const cell of morro) expect(state.cells[index(cell)]?.f).toBe(0.03)
    },
    YEAR_TEST_TIMEOUT_MS,
  )

  it(
    'grows an unheld cell back towards the map cover',
    () => {
      let state = createWeatherState(WORLD_CELLS, 3)
      setTreeCover(state, refs, 0.03)
      state = run(state, 365 * HOURS_PER_DAY)
      for (const cell of morro) expect(state.cells[index(cell)]?.f).toBeGreaterThan(0.5)
    },
    YEAR_TEST_TIMEOUT_MS,
  )

  it('lets a released cell grow again', () => {
    let state = createWeatherState(WORLD_CELLS, 3)
    setTreeCover(state, refs, 0.03, { held: true })
    releaseTreeCover(state, refs)
    state = run(state, 100 * HOURS_PER_DAY)
    expect(state.cells[index(morro[0] as (typeof morro)[number])]?.f).toBeGreaterThan(0.03)
  })
})

describe('weatherAt', () => {
  const state = run(createWeatherState(WORLD_CELLS, 3), 30 * HOURS_PER_DAY, 350 * HOURS_PER_DAY)
  const cell = WORLD_CELLS[9 * WORLD_COLS + 14] as (typeof WORLD_CELLS)[number]

  it('equals the cell at a cell centre', () => {
    const reading = weatherAt(state, cellCentre(cell))
    const own = state.cells[cell.y * WORLD_COLS + cell.x]
    expect(reading.temperature).toBeCloseTo(own?.T ?? NaN, 9)
    expect(reading.rainMm).toBeCloseTo(own?.rainMm ?? NaN, 9)
    expect(reading.cloud).toBeCloseTo(own?.cc ?? NaN, 9)
  })

  it('changes smoothly across a cell line', () => {
    const line = (cell.x + 1) * WORLD_CELL_KM
    const y = cellCentre(cell).y
    const west = weatherAt(state, { x: line - 0.5, y })
    const east = weatherAt(state, { x: line + 0.5, y })
    expect(Math.abs(west.temperature - east.temperature)).toBeLessThan(1)
  })
})
