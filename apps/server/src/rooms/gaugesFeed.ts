import {
  WORLD_COLS,
  cellAt,
  cellHour,
  farmInstruments,
  readGauges,
  type EpochMs,
  type PlayerDoc,
  type WeatherGauges,
  type WeatherHour,
} from '@ff2/shared'
import type { SkySource } from './skyFeed'
import type { SoilSource } from './soilFeed'

/** How far back the instruments look: the rain gauge's week. */
const GAUGE_HOURS = 7 * 24

/**
 * What the weather instruments on a player's own farm read now (#306), wherever the player is (Lucas 2027-01-02): the
 * barometer from the kept forecast, the rain gauge and the hygrometer from the farm cell's last week, held in memory.
 */
export function gaugesOf(source: SkySource & SoilSource, doc: PlayerDoc, now: EpochMs): WeatherGauges {
  const { world, biome } = doc.farm
  const cell = cellAt(world)
  const rows = new Map<number, WeatherHour>()
  for (const row of source.recentHours(source.hour - GAUGE_HOURS + 1, source.hour) ?? []) rows.set(row.hour, row)
  const rowAt = (hour: number) => {
    const row = rows.get(hour)
    return cell && row && cellHour(row, cell.y * WORLD_COLS + cell.x)
  }
  return readGauges({ now, rowAt, rainChance: source.rainChanceAt(world), biome }, farmInstruments(doc))
}
