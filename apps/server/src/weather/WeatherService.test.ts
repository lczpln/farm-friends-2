import { HOUR_MS, WEATHER_DOC_KEY, weatherHourOf, weatherHourStart, type WeatherDoc } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { GameStore, type StorePersistence } from '../store/GameStore'
import { WEATHER_CATCH_UP_MAX_HOURS, WEATHER_SPIN_UP_HOURS, WeatherService } from './WeatherService'
import { createMemoryWeatherHistory } from './weatherHistoryStore'

/** 2026-12-10 12:00 Brasília, a summer day. */
const START_MS = Date.UTC(2026, 11, 10, 15, 0, 0)
const TEST_TIMEOUT_MS = 60_000

function setup(initial?: WeatherDoc) {
  let now = START_MS
  const persistence: StorePersistence = {
    loadAll: async () => ({
      players: [],
      worldDocs: initial ? { [WEATHER_DOC_KEY]: initial } : ({} as Record<string, WeatherDoc>),
    }),
    save: async () => undefined,
  }
  const store = new GameStore(persistence)
  const history = createMemoryWeatherHistory()
  const service = new WeatherService({ store, history, now: () => now })
  return {
    store,
    history,
    service,
    advance: (ms: number) => {
      now += ms
    },
    boot: async () => {
      await store.hydrate()
      await service.start()
    },
  }
}

describe('WeatherService', () => {
  it(
    'starts a neutral sky that spins up, and steps one game hour at a time',
    async () => {
      const t = setup()
      await t.boot()
      expect(t.service.hour).toBe(weatherHourOf(START_MS))
      const before = t.service.hour
      t.service.tick()
      expect(t.service.hour).toBe(before)
      t.advance(HOUR_MS)
      t.service.tick()
      expect(t.service.hour).toBe(before + 1)
    },
    TEST_TIMEOUT_MS,
  )

  it(
    'catches up two missed hours after a restart with no hole in the history',
    async () => {
      const first = setup()
      await first.boot()
      const saved = first.store.getWorldDoc<WeatherDoc>(WEATHER_DOC_KEY) as WeatherDoc
      const second = setup(structuredClone(saved))
      second.advance(2 * HOUR_MS)
      await second.boot()
      expect(second.service.hour).toBe(saved.hour + 2)
      const rows = [...second.history.rows.keys()].sort((a, b) => a - b)
      expect(rows).toEqual([saved.hour + 1, saved.hour + 2])
    },
    TEST_TIMEOUT_MS,
  )

  it(
    'starts neutral and spins up when the sky was saved longer ago than the catch-up limit',
    async () => {
      const first = setup()
      await first.boot()
      const saved = structuredClone(first.store.getWorldDoc<WeatherDoc>(WEATHER_DOC_KEY) as WeatherDoc)
      const second = setup(saved)
      second.advance((WEATHER_CATCH_UP_MAX_HOURS + 5) * HOUR_MS)
      await second.boot()
      expect(second.history.rows.size).toBe(WEATHER_SPIN_UP_HOURS)
      expect(second.service.hour).toBe(weatherHourOf(START_MS + (WEATHER_CATCH_UP_MAX_HOURS + 5) * HOUR_MS))
    },
    TEST_TIMEOUT_MS,
  )

  it(
    'makes a forecast with a rain share between 0 and 1 per cell and one guessed day',
    async () => {
      const t = setup()
      await t.boot()
      const forecast = t.service.forecast
      expect(forecast).toBeDefined()
      expect(forecast?.rainChance.length).toBe(640)
      expect(forecast?.rainChance.every((share) => share >= 0 && share <= 1)).toBe(true)
      expect(forecast?.guessRainMm.length).toBe(24)
      expect(forecast?.fromHour).toBe(t.service.hour)
    },
    TEST_TIMEOUT_MS,
  )

  it(
    'has a forecast right after a restart within the same hour, when no hour is stepped',
    async () => {
      const first = setup()
      await first.boot()
      const saved = structuredClone(first.store.getWorldDoc<WeatherDoc>(WEATHER_DOC_KEY) as WeatherDoc)
      const second = setup(saved)
      await second.boot()
      expect(second.history.rows.size).toBe(0)
      expect(second.service.forecast).toEqual(first.service.forecast)
    },
    TEST_TIMEOUT_MS,
  )

  it(
    'reads old hours back from the history store',
    async () => {
      const t = setup()
      await t.boot()
      const rows = await t.service.hours(t.service.hour - 5, t.service.hour)
      expect(rows.map((row) => row.hour)).toEqual([
        t.service.hour - 5,
        t.service.hour - 4,
        t.service.hour - 3,
        t.service.hour - 2,
        t.service.hour - 1,
        t.service.hour,
      ])
      expect(weatherHourStart(rows[0]?.hour ?? 0)).toBeLessThan(START_MS)
    },
    TEST_TIMEOUT_MS,
  )
})
