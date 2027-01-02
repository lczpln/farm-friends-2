import {
  WEATHER_HISTORY_HOURS,
  cellAt,
  cellHour,
  growthHourOf,
  isWetDawn,
  NEST,
  skyOfHour,
  soilHourOf,
  weatherCalendarOf,
  weatherHourOf,
  weatherHourStart,
  RAIN_WETS_FROM_MM,
  WORLD_COLS,
  type Biome,
  type CellHour,
  type GrowthHour,
  type SoilHour,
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
  /** The same rows when they are all still in memory (`WEATHER_MEMORY_HOURS`), else undefined. */
  recentHours: (fromHour: number, toHour: number) => WeatherHour[] | undefined
}

/** An hour of the farm: its cell's for the soil, and what the player's own clock shows there for the crops. */
interface FarmHour extends CellHour {
  grow: GrowthHour
}

/** Hours the feed keeps before the first one the farm has not felt: a dawn asks for the rain of the day before. */
const HOURS_BEFORE = NEST.rainHours

/**
 * Tells a farm's soil the weather it missed: the rows of the history for the farm's cell since the doc's `soilHour`,
 * boiled down to what the soil and the crops need (`SoilWeather`) and sent with the farm's tick, so the client's copy settles the
 * same way. A farm nobody opened for days reads its backlog from the store once, when its room opens (`load`).
 */
export class SoilFeed {
  private readonly cellIndex: number | undefined
  /** The cell's hours the farm still needs: `HOURS_BEFORE` the first hour it has not felt, and everything since. */
  private rows = new Map<number, FarmHour>()

  constructor(
    private readonly source: SoilSource | undefined,
    private readonly point: PlayerDoc['farm']['world'],
    private readonly biome: Biome,
  ) {
    const cell = cellAt(point)
    this.cellIndex = cell ? cell.y * WORLD_COLS + cell.x : undefined
  }

  /** Reads the rows the doc has not felt yet, and the hours before them, that are too old for memory. Call before the room takes its first seat. */
  async load(doc: PlayerDoc): Promise<void> {
    if (!this.source) return
    const from = doc.soilHour === 0 ? this.source.hour : doc.soilHour
    const rows = await this.source.hours(
      Math.max(from - HOURS_BEFORE, this.source.hour - WEATHER_HISTORY_HOURS),
      this.source.hour,
    )
    this.rows = new Map(rows.flatMap((row) => this.cellOf(row).map((cell) => [row.hour, cell] as const)))
  }

  private cellOf(row: WeatherHour): FarmHour[] {
    const cell = this.cellIndex === undefined ? undefined : cellHour(row, this.cellIndex)
    return cell ? [{ ...cell, grow: growthHourOf(skyOfHour(row, this.point)) }] : []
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
      hours.push({
        ...soilHourOf(cell, rows.get(hour - 1), weatherCalendarOf(hour).hour, this.biome),
        grow: cell.grow,
        ...(isWetDawn(rowAt, hour) && { wetDawn: true as const }),
      })
    }
    // What is older than the hours kept before the first hour is not needed again.
    for (const hour of rows.keys()) if (hour < first - HOURS_BEFORE) rows.delete(hour)
    return { fromHour: first, hours }
  }
}
