import { WEATHER_HISTORY_HOURS, type WeatherHour } from '@ff2/shared'
import { asc, gte, lt, sql } from 'drizzle-orm'
import type { Database } from '../db/database'
import { weatherHours } from '../db/schema'

/** Where the sky's hourly history lives. The service never reads Postgres itself. */
export interface WeatherHistoryStore {
  /** Writes the hours (an hour written twice keeps the last write). */
  save: (rows: readonly WeatherHour[]) => Promise<void>
  /** The stored hours from `fromHour` on, oldest first. */
  load: (fromHour: number) => Promise<WeatherHour[]>
  /** Deletes every hour older than the history keeps. */
  prune: (latestHour: number) => Promise<void>
}

export function createPostgresWeatherHistory(db: Database): WeatherHistoryStore {
  return {
    save: async (rows) => {
      if (rows.length === 0) return
      await db
        .insert(weatherHours)
        .values(rows.map((row) => ({ hour: row.hour, data: row })))
        .onConflictDoUpdate({ target: weatherHours.hour, set: { data: sql`excluded.data` } })
    },
    load: async (fromHour) => {
      const found = await db
        .select({ data: weatherHours.data })
        .from(weatherHours)
        .where(gte(weatherHours.hour, fromHour))
        .orderBy(asc(weatherHours.hour))
      return found.map((row) => row.data)
    },
    prune: async (latestHour) => {
      await db.delete(weatherHours).where(lt(weatherHours.hour, latestHour - WEATHER_HISTORY_HOURS))
    },
  }
}

/** An in-memory history for tests. */
export function createMemoryWeatherHistory(): WeatherHistoryStore & { rows: Map<number, WeatherHour> } {
  const rows = new Map<number, WeatherHour>()
  return {
    rows,
    save: async (saved) => {
      for (const row of saved) rows.set(row.hour, row)
    },
    load: async (fromHour) => [...rows.values()].filter((row) => row.hour >= fromHour).sort((a, b) => a.hour - b.hour),
    prune: async (latestHour) => {
      for (const hour of rows.keys()) if (hour < latestHour - WEATHER_HISTORY_HOURS) rows.delete(hour)
    },
  }
}
