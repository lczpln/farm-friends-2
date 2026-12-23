import { describe, expect, it } from 'vitest'
import type { Biome } from '../account/biomes'
import { isFrontRain, spellHours, type RainSpell } from './rainSpells'
import { BIOME_LIST, HOURS_PER_DAY, simulateYear, type BiomeYear } from './weatherYearRun'

/**
 * The yearly check of #301 on the drawn map (#299): 5 seeds, one spin-up year, then the measured year. The bands
 * follow the owner's approved sky of 2026-12-16 (condensation rain, trees by physics, fronts mostly in summer): where
 * the issue's first targets were old goals (a drier winter, serra frost, dew) the bands hold what that sky does.
 */
const SEEDS = [1, 2, 3, 4, 5]
const TEST_TIMEOUT_MS = 600_000
/** The yearly rain of #301's baseline table (mean of seeds 1 to 3, mm) and how far a biome may stray from it. */
const BASELINE_MM: Record<Biome, number> = { serra: 2263, campo: 1040, rio: 1294, mata: 1505 }
const BASELINE_TOLERANCE = 0.1
/** Yearly rain bands of #301 (mean of the seeds), mm. */
const YEARLY_MM: Record<Biome, readonly [number, number]> = {
  serra: [1800, 2800],
  campo: [1000, 1400],
  rio: [1200, 1700],
  mata: [1400, 2100],
}
const SUMMER_RAIN_DAYS: Record<Biome, readonly [number, number]> = {
  serra: [0.5, 0.85],
  campo: [0.5, 0.7],
  rio: [0.5, 0.7],
  mata: [0.5, 0.7],
}
const WINTER_RAIN_DAYS: readonly [number, number] = [0.05, 0.2]
/** The campo's dry season: months May to September under this many mm, December and January over the other. */
const DRY_MONTH_MM = 60
const WET_MONTH_MM = 150
const MIN_DRY_MONTHS = 4
const MAY = 4
const SEPTEMBER = 8
const DECEMBER = 11
const JANUARY = 0
const CAMPO_SUMMER_HIGH: readonly [number, number] = [29, 33]
const CAMPO_HOTTEST: readonly [number, number] = [34, 36]
const SERRA_COOLER_BY: readonly [number, number] = [2, 4]
const LOWLAND_WINTER_LOW: readonly [number, number] = [9, 14]
const LOWLANDS: readonly Biome[] = ['campo', 'rio', 'mata']
const LONGEST_DRY_SPELL_DAYS = 60
/** How the rain comes (#301's table, checked by #403): it emerges from the model, nothing scripts a length or an hour. */
const HEAT_STORM_MEDIAN_HOURS: readonly [number, number] = [2, 6]
const AFTERNOON: readonly [number, number] = [12, 20]
const AFTERNOON_STORM_SHARE = 0.55
const FRONT_RAIN_MEDIAN_HOURS: readonly [number, number] = [10, 20]
const SHORT_RAIN_HOURS = 1
const LONG_RAIN_HOURS = 12
const WINTER_LONG_RAIN_HOURS = 6
const WINTER_FRONT_SHARE = 0.5
/** Storm days a month, what the approved sky does (owner, 2026-12-23: "Deixar o céu como está", not the 2 to 4 of #301). */
const SUMMER_STORM_DAYS: Record<Biome, readonly [number, number]> = {
  serra: [18, 21],
  campo: [10, 15],
  rio: [10, 15],
  mata: [10, 15],
}
const WINTER_STORM_DAYS_MAX: Record<Biome, number> = { serra: 2.5, campo: 1, rio: 1, mata: 1 }
/** Fog lasts the whole night, not only dawn (owner, 2026-12-23: "Deixar a noite toda"). */
const MIN_NIGHT_FOG_SHARE = 0.95
const LOWLAND_SUMMER_RAIN_DAY_MM: readonly [number, number] = [8, 16]

const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length
const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!
const shareOf = <T>(items: T[], holds: (item: T) => boolean): number => items.filter(holds).length / items.length
const startsInAfternoon = (rain: RainSpell): boolean => {
  const hour = rain.startHour % HOURS_PER_DAY
  return hour >= AFTERNOON[0] && hour < AFTERNOON[1]
}

describe('a year of weather on the drawn map', () => {
  const years: Record<Biome, BiomeYear>[] = []
  const meanOf = (biome: Biome, pick: (year: BiomeYear) => number): number =>
    mean(years.map((year) => pick(year[biome])))

  it(
    'simulates the seeds',
    () => {
      for (const seed of SEEDS) years.push(simulateYear(seed))
      expect(years).toHaveLength(SEEDS.length)
    },
    TEST_TIMEOUT_MS,
  )

  it('keeps each biome within 10 % of the #301 baseline table and inside its yearly band', () => {
    for (const biome of BIOME_LIST) {
      const rain = meanOf(biome, (year) => year.rainMm)
      expect(rain).toBeGreaterThan(BASELINE_MM[biome] * (1 - BASELINE_TOLERANCE))
      expect(rain).toBeLessThan(BASELINE_MM[biome] * (1 + BASELINE_TOLERANCE))
      expect(rain).toBeGreaterThan(YEARLY_MM[biome][0])
      expect(rain).toBeLessThan(YEARLY_MM[biome][1])
    }
  })

  it('keeps the campo driest and the serra wettest on every seed', () => {
    for (const year of years) {
      expect(year.campo.rainMm).toBeLessThan(year.rio.rainMm)
      expect(year.rio.rainMm).toBeLessThan(year.mata.rainMm)
      expect(year.mata.rainMm).toBeLessThan(year.serra.rainMm)
    }
  })

  it('rains on the summer share of days of each biome and on 5 to 20 % of winter days', () => {
    for (const biome of BIOME_LIST) {
      const summer = meanOf(biome, (year) => year.summerRainDays)
      expect(summer).toBeGreaterThan(SUMMER_RAIN_DAYS[biome][0])
      expect(summer).toBeLessThan(SUMMER_RAIN_DAYS[biome][1])
      const winter = meanOf(biome, (year) => year.winterRainDays)
      expect(winter).toBeGreaterThan(WINTER_RAIN_DAYS[0])
      expect(winter).toBeLessThan(WINTER_RAIN_DAYS[1])
    }
  })

  it('gives the campo a dry season by itself and a wet December and January', () => {
    const months = (month: number) => meanOf('campo', (year) => year.monthlyMm[month] as number)
    let dry = 0
    for (let month = MAY; month <= SEPTEMBER; month++) if (months(month) < DRY_MONTH_MM) dry++
    expect(dry).toBeGreaterThanOrEqual(MIN_DRY_MONTHS)
    expect(months(DECEMBER)).toBeGreaterThan(WET_MONTH_MM)
    expect(months(JANUARY)).toBeGreaterThan(WET_MONTH_MM)
  })

  it('is as hot as a Brazilian summer in the campo, the serra cooler, mild winter lows in the lowlands', () => {
    const campoHigh = meanOf('campo', (year) => year.summerHigh)
    expect(campoHigh).toBeGreaterThan(CAMPO_SUMMER_HIGH[0])
    expect(campoHigh).toBeLessThan(CAMPO_SUMMER_HIGH[1])
    const hottest = Math.max(...years.map((year) => year.campo.hottest))
    expect(hottest).toBeGreaterThan(CAMPO_HOTTEST[0])
    expect(hottest).toBeLessThan(CAMPO_HOTTEST[1])
    const cooler = campoHigh - meanOf('serra', (year) => year.summerHigh)
    expect(cooler).toBeGreaterThan(SERRA_COOLER_BY[0])
    expect(cooler).toBeLessThan(SERRA_COOLER_BY[1])
    for (const biome of LOWLANDS) {
      const low = meanOf(biome, (year) => year.winterLow)
      expect(low).toBeGreaterThan(LOWLAND_WINTER_LOW[0])
      expect(low).toBeLessThan(LOWLAND_WINTER_LOW[1])
    }
  })

  it('never goes longer than two months without rain', () => {
    for (const biome of BIOME_LIST) {
      for (const year of years) expect(year[biome].longestDrySpell).toBeLessThanOrEqual(LONGEST_DRY_SPELL_DAYS)
    }
  })

  it('brings short summer heat storms, mostly in the afternoon, and long front rains, in every biome', () => {
    for (const biome of BIOME_LIST) {
      const rains = years.flatMap((year) => year[biome].summerRains)
      const heatStorms = rains.filter((rain) => !isFrontRain(rain))
      const heatMedian = median(heatStorms.map(spellHours))
      expect(heatMedian, biome).toBeGreaterThanOrEqual(HEAT_STORM_MEDIAN_HOURS[0])
      expect(heatMedian, biome).toBeLessThanOrEqual(HEAT_STORM_MEDIAN_HOURS[1])
      expect(shareOf(heatStorms, startsInAfternoon), biome).toBeGreaterThanOrEqual(AFTERNOON_STORM_SHARE)
      const frontMedian = median(rains.filter(isFrontRain).map(spellHours))
      expect(frontMedian, biome).toBeGreaterThanOrEqual(FRONT_RAIN_MEDIAN_HOURS[0])
      expect(frontMedian, biome).toBeLessThanOrEqual(FRONT_RAIN_MEDIAN_HOURS[1])
      const lengths = rains.map(spellHours)
      expect(Math.min(...lengths), biome).toBe(SHORT_RAIN_HOURS)
      expect(Math.max(...lengths), biome).toBeGreaterThan(LONG_RAIN_HOURS)
    }
  })

  it('brings most long winter rains with a front', () => {
    for (const biome of BIOME_LIST) {
      const long = years
        .flatMap((year) => year[biome].winterRains)
        .filter((rain) => spellHours(rain) >= WINTER_LONG_RAIN_HOURS)
      expect(shareOf(long, isFrontRain), biome).toBeGreaterThan(WINTER_FRONT_SHARE)
    }
  })

  it('rains 8 to 16 mm on a rainy summer day in the lowlands', () => {
    for (const biome of LOWLANDS) {
      const mm = meanOf(biome, (year) => year.summerRainDayMm)
      expect(mm, biome).toBeGreaterThan(LOWLAND_SUMMER_RAIN_DAY_MM[0])
      expect(mm, biome).toBeLessThan(LOWLAND_SUMMER_RAIN_DAY_MM[1])
    }
  })

  it('storms on 10 to 15 summer days a month (serra 18 to 21) and hardly ever in winter', () => {
    for (const biome of BIOME_LIST) {
      const summer = meanOf(biome, (year) => year.summerStormDays)
      expect(summer, biome).toBeGreaterThanOrEqual(SUMMER_STORM_DAYS[biome][0])
      expect(summer, biome).toBeLessThanOrEqual(SUMMER_STORM_DAYS[biome][1])
      expect(
        meanOf(biome, (year) => year.winterStormDays),
        biome,
      ).toBeLessThanOrEqual(WINTER_STORM_DAYS_MAX[biome])
    }
  })

  it('keeps the fog to the night, with more of it in the rio than in the campo, on every seed', () => {
    for (const year of years) {
      for (const biome of BIOME_LIST)
        expect(year[biome].nightFogShare, biome).toBeGreaterThanOrEqual(MIN_NIGHT_FOG_SHARE)
      expect(year.rio.fogHours).toBeGreaterThan(year.campo.fogHours)
    }
  })
})
