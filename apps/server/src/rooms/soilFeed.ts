import {
  WEATHER_HISTORY_HOURS,
  cellAt,
  cellHour,
  farmInstruments,
  readGauges,
  growthHourAt,
  isWetDawn,
  WEATHER_MEAN_HOURS,
  soilHourOf,
  weatherCalendarOf,
  weatherHourOf,
  weatherHourStart,
  RAIN_WETS_FROM_MM,
  WORLD_COLS,
  type Biome,
  type CellHour,
  type SoilHour,
  type EpochMs,
  type PlayerDoc,
  type SoilWeather,
  type WeatherGauges,
  type WeatherHour,
} from '@ff2/shared'

/** The last day: the only rows a farm's gauges may not hold yet (newer than its last settle). */
const HOURS_PER_DAY = 24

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
 * boiled down to what the soil and the crops need (`SoilWeather`) and sent with the farm's tick, so the client's copy settles the
 * same way. A farm nobody opened for days reads its backlog from the store once, when its room opens (`load`).
 */
export class SoilFeed {
  private readonly cellIndex: number | undefined
  /** The cell's hours the farm still needs: the 7 days before the first hour it has not felt, and everything since. */
  private rows = new Map<number, CellHour>()

  constructor(
    private readonly source: SoilSource | undefined,
    point: PlayerDoc['farm']['world'],
    private readonly biome: Biome,
  ) {
    const cell = cellAt(point)
    this.cellIndex = cell ? cell.y * WORLD_COLS + cell.x : undefined
  }

  /** Reads the rows the doc has not felt yet, and the week before them, that are too old for memory. Call before the room takes its first seat. */
  async load(doc: PlayerDoc): Promise<void> {
    if (!this.source) return
    const from = doc.soilHour === 0 ? this.source.hour : doc.soilHour
    const rows = await this.source.hours(
      Math.max(from - WEATHER_MEAN_HOURS, this.source.hour - WEATHER_HISTORY_HOURS),
      this.source.hour,
    )
    this.rows = new Map(rows.flatMap((row) => this.cellOf(row).map((cell) => [row.hour, cell] as const)))
  }

  private cellOf(row: WeatherHour): CellHour[] {
    const cell = this.cellIndex === undefined ? undefined : cellHour(row, this.cellIndex)
    return cell ? [cell] : []
  }

  /**
   * What the farm's weather instruments read now (#306): the rain gauge and the hygrometer from the cell's rows, the
   * barometer from the kept forecast's chance; only the instruments standing on the farm are read.
   */
  gauges(doc: PlayerDoc, now: EpochMs, rainChance: number | undefined): WeatherGauges {
    // The week before is held since `load`; only the last day's rows may be newer than the last settle.
    if (this.source) this.remember(this.source.recentHours(this.source.hour - HOURS_PER_DAY, this.source.hour))
    const rows = this.rows
    return readGauges({ now, rowAt: (hour) => rows.get(hour), rainChance, biome: this.biome }, farmInstruments(doc))
  }

  private remember(rows: readonly WeatherHour[] | undefined): void {
    for (const row of rows ?? []) for (const cell of this.cellOf(row)) this.rows.set(row.hour, cell)
  }

  /** New soil missed this hour's settlement. Give it exactly the same fill time, never a previous hour's rain. */
  rainAt(now: EpochMs): EpochMs | undefined {
    const hour = weatherHourOf(now)
    if (this.source?.hour !== hour) return undefined
    if (!this.rows.has(hour)) this.remember(this.source.recentHours(hour, hour))
    return (this.rows.get(hour)?.rainMm ?? 0) >= RAIN_WETS_FROM_MM ? weatherHourStart(hour) : undefined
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
    this.remember(source.recentHours(first - 1, last))
    const rows = this.rows
    const rowAt = (hour: number): CellHour | undefined => rows.get(hour)
    const hours: SoilHour[] = []
    for (let hour = first; hour <= last; hour++) {
      const cell = rows.get(hour)
      // A row the history lost counts as a hot dry hour: nothing is stretched, nothing rains, the farm's table grows the crops.
      if (!cell) {
        hours.push({ rain: false, dew: false, stretch: 0 })
        continue
      }
      const grow = growthHourAt(rowAt, hour)
      hours.push({
        ...soilHourOf(cell, rows.get(hour - 1), weatherCalendarOf(hour).hour, this.biome),
        ...(grow && { grow }),
        ...(isWetDawn(rowAt, hour) && { wetDawn: true as const }),
      })
    }
    // What is older than the week before the first hour is not needed again.
    for (const hour of rows.keys()) if (hour < first - WEATHER_MEAN_HOURS) rows.delete(hour)
    return { fromHour: first, hours }
  }
}
