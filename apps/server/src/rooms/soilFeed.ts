import {
  WEATHER_HISTORY_HOURS,
  cellAt,
  cellHour,
  soilHourOf,
  weatherCalendarOf,
  weatherHourOf,
  WORLD_COLS,
  type Biome,
  type CellHour,
  type EpochMs,
  type PlayerDoc,
  type SoilWeather,
  type WeatherHour,
} from '@ff2/shared'

/** What a room needs of the world sky's history to let the weather act on its farm's soil (#302). */
export interface SoilSource {
  /** The game hour the sky is stepped to. */
  readonly hour: number
  /** The history rows between two game hours (inclusive), oldest first, read from the store when old. */
  hours: (fromHour: number, toHour: number) => Promise<WeatherHour[]>
  /** The same rows when they are all still in memory (the last two days), else undefined. */
  recentHours: (fromHour: number, toHour: number) => WeatherHour[] | undefined
}

/**
 * Tells a farm's soil the weather it missed: the rows of the history for the farm's cell since the doc's `soilHour`,
 * boiled down to what the soil needs (`SoilWeather`) and sent with the farm's tick, so the client's copy settles the
 * same way. A farm nobody opened for days reads its backlog from the store once, when its room opens (`load`).
 */
export class SoilFeed {
  private readonly cellIndex: number | undefined
  /** The cell's hours too old for memory, read once when the room opens. */
  private backlog = new Map<number, CellHour>()

  constructor(
    private readonly source: SoilSource | undefined,
    point: PlayerDoc['farm']['world'],
    private readonly biome: Biome,
  ) {
    const cell = cellAt(point)
    this.cellIndex = cell ? cell.y * WORLD_COLS + cell.x : undefined
  }

  /** Reads the rows the doc has not felt yet that are too old for memory. Call before the room takes its first seat. */
  async load(doc: PlayerDoc): Promise<void> {
    if (!this.source || doc.soilHour === 0) return
    const rows = await this.source.hours(
      Math.max(doc.soilHour - 1, this.source.hour - WEATHER_HISTORY_HOURS),
      this.source.hour,
    )
    this.backlog = new Map(rows.flatMap((row) => this.cellOf(row).map((cell) => [row.hour, cell] as const)))
  }

  /** Lets go of the backlog once the farm has settled it. */
  release(): void {
    this.backlog.clear()
  }

  private cellOf(row: WeatherHour): CellHour[] {
    const cell = this.cellIndex === undefined ? undefined : cellHour(row, this.cellIndex)
    return cell ? [cell] : []
  }

  /** The weather the farm has not felt yet at `now`, or undefined when there is none (or no sky yet). */
  weather(doc: PlayerDoc, now: EpochMs): SoilWeather | undefined {
    const { source, cellIndex } = this
    if (!source || cellIndex === undefined) return undefined
    const last = Math.min(source.hour, weatherHourOf(now))
    // A farm never settled only starts counting from the next row.
    if (doc.soilHour === 0) return { fromHour: last + 1, hours: [] }
    const first = Math.max(doc.soilHour, source.hour - WEATHER_HISTORY_HOURS)
    if (first > last) return undefined
    const rows = new Map(this.backlog)
    for (const row of source.recentHours(first - 1, last) ?? [])
      for (const cell of this.cellOf(row)) rows.set(row.hour, cell)
    const hours = []
    for (let hour = first; hour <= last; hour++) {
      const cell = rows.get(hour)
      // A row the history lost counts as a hot dry hour: nothing is stretched, nothing rains.
      if (!cell) {
        hours.push({ rain: false, dew: false, stretch: 0 })
        continue
      }
      hours.push(soilHourOf(cell, rows.get(hour - 1), weatherCalendarOf(hour).hour, this.biome))
    }
    return { fromHour: first, hours }
  }
}
