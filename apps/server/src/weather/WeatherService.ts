import {
  WEATHER_CONSTANTS,
  WEATHER_DOC_KEY,
  WEATHER_DOC_VERSION,
  WEATHER_HISTORY_HOURS,
  WORLD_COLS,
  cellAt,
  createWeatherState,
  forecastWeather,
  hillCover,
  recordWeatherHour,
  saturation,
  setTreeCover,
  stepWeather,
  weatherAt,
  weatherCalendarOf,
  weatherHourOf,
  WORLD_CELLS,
  type SkyReading,
  type WeatherDoc,
  type WeatherForecast,
  type WeatherHour,
  type WeatherState,
  type WorldCell,
  type WorldPoint,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { WeatherHistoryStore } from './weatherHistoryStore'

/** How much missed time the sky replays after a restart; longer than this it starts neutral and spins up (my default, #300). */
export const WEATHER_CATCH_UP_MAX_HOURS = 7 * 24
export const WEATHER_SPIN_UP_HOURS = 3 * 24
/** Hours of history kept in memory: the week every player's rain gauge reads (`gaugesOf`) and a day to spare; older ones are read from the history store. */
export const WEATHER_MEMORY_HOURS = 8 * 24

export interface WeatherServiceOptions {
  store: GameStore
  history: WeatherHistoryStore
  /** The game clock (epoch ms). */
  now: () => number
  world?: readonly WorldCell[]
  onError?: (error: unknown) => void
  /** Seed of a brand new sky. */
  seed?: number
  /** The share (0 to 1) of the full forest standing, held as the Morro de todos' tree cover each hour (#319). */
  forestShare?: () => number
}

/**
 * The one world sky of the whole server (#300): stepped once per game hour from the game clock, saved with the store's
 * flush, hour by hour into the history, and forecast every hour. Nothing here can make it rain: it only steps the model.
 */
export class WeatherService {
  private readonly world: readonly WorldCell[]
  private readonly recent: WeatherHour[] = []
  private pendingHistory: WeatherHour[] = []
  private doc: WeatherDoc | undefined
  private latestForecast: WeatherForecast | undefined
  private lastError: unknown

  constructor(private readonly options: WeatherServiceOptions) {
    this.world = options.world ?? WORLD_CELLS
  }

  /** Loads the saved sky (or makes a neutral one) and replays the time missed since it was saved. */
  async start(): Promise<void> {
    const saved = this.options.store.getWorldDoc<WeatherDoc>(WEATHER_DOC_KEY)
    const hourNow = weatherHourOf(this.options.now())
    if (saved) {
      this.doc = saved
      const missed = hourNow - saved.hour
      if (missed > WEATHER_CATCH_UP_MAX_HOURS) this.restartNeutral(hourNow - WEATHER_SPIN_UP_HOURS)
    } else {
      this.restartNeutral(hourNow - WEATHER_SPIN_UP_HOURS)
    }
    const since = hourNow - WEATHER_MEMORY_HOURS
    this.recent.push(...(await this.options.history.load(since)))
    this.advance()
    // The forecast is not saved: a restart within the hour of the saved sky steps nothing and would have none.
    if (!this.latestForecast) this.lookAhead()
    await this.persistHistory()
  }

  /** Steps every game hour that has passed. Cheap when none has: the server calls it every minute. */
  tick(): void {
    this.advance()
    this.persistHistory().catch((error: unknown) => {
      this.lastError = error
      this.options.onError?.(error)
    })
  }

  get state(): WeatherState {
    return this.requireDoc().state
  }

  /** The game hour the sky is stepped to. */
  get hour(): number {
    return this.requireDoc().hour
  }

  /** The sky at a farm's (or the village's) point. */
  skyAt(point: WorldPoint): SkyReading {
    return weatherAt(this.state, point)
  }

  /** The forecast's chance of rain in the next 6 hours at a point (the barometer, #306). */
  rainChanceAt(point: WorldPoint): number | undefined {
    const cell = cellAt(point)
    return cell ? this.latestForecast?.rainChance[cell.y * WORLD_COLS + cell.x] : undefined
  }

  /** The forecast made at the last hour (undefined until the first one is made). */
  get forecast(): WeatherForecast | undefined {
    return this.latestForecast
  }

  get failure(): unknown {
    return this.lastError
  }

  /** The hours between two game hours (inclusive), from memory and the history store, oldest first. */
  async hours(fromHour: number, toHour: number): Promise<WeatherHour[]> {
    const floor = this.hour - WEATHER_HISTORY_HOURS
    const start = Math.max(fromHour, floor)
    const inMemory = new Map(this.recent.map((row) => [row.hour, row]))
    const stored = start < this.hour - WEATHER_MEMORY_HOURS ? await this.options.history.load(start) : []
    for (const row of stored) if (!inMemory.has(row.hour)) inMemory.set(row.hour, row)
    return [...inMemory.values()]
      .filter((row) => row.hour >= start && row.hour <= toHour)
      .sort((a, b) => a.hour - b.hour)
  }

  /** The rows between two game hours when all of them are still in memory (`WEATHER_MEMORY_HOURS`); undefined when older ones are needed. */
  recentHours(fromHour: number, toHour: number): WeatherHour[] | undefined {
    if (fromHour < this.hour - WEATHER_MEMORY_HOURS + 1) return undefined
    return this.recent.filter((row) => row.hour >= fromHour && row.hour <= toHour)
  }

  private requireDoc(): WeatherDoc {
    if (!this.doc) throw new Error('weather service not started')
    return this.doc
  }

  private restartNeutral(fromHour: number): void {
    this.doc = { v: WEATHER_DOC_VERSION, state: createWeatherState(this.world, this.options.seed ?? 3), hour: fromHour }
    this.options.store.setWorldDoc(WEATHER_DOC_KEY, this.doc)
  }

  private advance(): void {
    const doc = this.requireDoc()
    const hourNow = weatherHourOf(this.options.now())
    if (doc.hour >= hourNow) return
    let state = doc.state
    const share = this.options.forestShare?.()
    for (let hour = doc.hour + 1; hour <= hourNow; hour++) {
      if (share !== undefined) this.holdHillCover(state, share)
      state = stepWeather(state, 1, this.world, weatherCalendarOf(hour), WEATHER_CONSTANTS)
      this.remember(recordWeatherHour(state, hour, saturation))
    }
    doc.state = state
    doc.hour = hourNow
    this.options.store.markWorldDirty(WEATHER_DOC_KEY)
    this.lookAhead()
  }

  private lookAhead(): void {
    const { state, hour } = this.requireDoc()
    this.latestForecast = forecastWeather(state, hour, this.world, WEATHER_CONSTANTS)
  }

  /** The Morro's trees reach the sky only as its cells' held tree cover: the model's own terms do the rest. */
  private holdHillCover(state: WeatherState, share: number): void {
    for (const cell of this.world) {
      if (cell.isHill) setTreeCover(state, [cell], hillCover(cell.f0, share), { held: true })
    }
  }

  private remember(row: WeatherHour): void {
    this.recent.push(row)
    this.pendingHistory.push(row)
    while (this.recent.length > WEATHER_MEMORY_HOURS) this.recent.shift()
  }

  private async persistHistory(): Promise<void> {
    if (this.pendingHistory.length === 0) return
    const rows = this.pendingHistory
    this.pendingHistory = []
    try {
      await this.options.history.save(rows)
      await this.options.history.prune(this.hour)
    } catch (error) {
      this.pendingHistory = [...rows, ...this.pendingHistory]
      throw error
    }
  }
}
