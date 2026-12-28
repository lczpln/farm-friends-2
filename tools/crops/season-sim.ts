/**
 * Crop seasons against the crop ladder (docs/design/crop-seasons.md).
 *
 * Same model as sim.ts (real-time growth while wet, the player replants the crop that pays most until the check-in
 * where they can harvest it), plus seasons.ts: growth speed by biome and real calendar month. Compares each biome
 * and start month with a world without seasons.
 *
 * Usage: pnpm tsx tools/crops/season-sim.ts [days]   |   pnpm tsx tools/crops/season-sim.ts --check
 */
import { Counter } from '../lib/counter'
import { intArg, isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed, signedFixed } from '../lib/pyFormat'
import { PyRandom } from '../lib/pyRandom'
import { LAST_LADDER_LEVEL } from './game-crops'
import { type CropRow, wetHoursOf } from './ladder'
import { Progress } from './progress'
import { type Biome, BIOMES, speed } from './seasons'
import { CROPS, MINUTES_PER_DAY, type Plot, START_MONEY, addPlots, checkIns, markLevels, weather } from './sim'

/** Long enough for the 2-looks player to reach the level of the ladder's last crop (about day 70 on the #144 curve), with seasons. */
export const DEFAULT_DAYS = 120
const DAYS_PER_MONTH = 365 / 12
const MONTHS = 12
const MINUTES_PER_HOUR = 60
export const START_MONTHS = [1, 4, 7, 10] // players join at any time of year
const CASUAL = 'casual (4 olhadas/dia)'
const MINIMAL = 'mínimo (2 olhadas/dia)'
export const PROFILES = [CASUAL, MINIMAL] as const
type Profile = (typeof PROFILES)[number]
/** Days more to the last crop than without seasons, at most. */
export const MAX_EXTRA_DAYS: Readonly<Record<Profile, number>> = { [CASUAL]: 13, [MINIMAL]: 6 }
export const MAX_MONEY_LOSS = 0.23 // share of the no-season money after the run (0.15, then 0.16, before the #144 curve and #145 crops; Lucas 2026-12-16: start hard, loosen later)
export const NIGHT_CROP_MINUTES = 4 * 60 // a crop this long covers a night or a working day
const NO_SEASON_BIOME: Biome = 'rio'
const NO_SEASON_MONTH = 1

export function monthOf(minute: number, startMonth: number): number {
  return ((startMonth - 1 + Math.trunc(minute / MINUTES_PER_DAY / DAYS_PER_MONTH)) % MONTHS) + 1
}

interface SeasonResult {
  levelDay: Map<number, number>
  money: number
  /** "<crop>|<full speed>" -> plantings */
  picks: Counter<string>
}

export function run(
  profile: string,
  days: number,
  biome: Biome,
  startMonth: number,
  seasons = true,
  seed = 1,
): SeasonResult {
  const rng = new PyRandom(seed)
  const checks = checkIns(profile, days)
  let money = START_MONEY
  const progress = new Progress()
  let level = 1
  const plots: Plot[] = []
  const levelDay = new Map<number, number>([[1, 0]])
  const picks = new Counter<string>()
  const wet = weather(rng, days + 2)
  const rate = (crop: CropRow, minute: number): number =>
    seasons ? speed(crop.name, biome, monthOf(minute, startMonth)) : 1

  checks.forEach((now, idx) => {
    progress.see(now)
    for (const p of plots) {
      if (p.crop) p.progress += Math.max(0, Math.min(now, p.wetUntil) - p.last) * rate(p.crop, p.last)
      p.last = now
    }
    for (const p of plots) {
      const c = p.crop
      if (c && p.progress >= c.minutes) {
        money += c.price * c.units
        progress.harvest(c.xp)
        p.crop = undefined
      }
    }
    const newLevel = progress.level
    markLevels(levelDay, level, newLevel, now)
    level = newLevel
    addPlots(plots, level, now)
    const future = checks.slice(idx + 1)
    for (const p of plots) {
      if (p.crop) continue
      let best: CropRow | undefined
      let bestScore = 0
      for (const c of CROPS) {
        if (c.level > level || c.seed > money) continue
        const back = future.find((t) => t >= now + c.minutes / rate(c, now))
        if (back === undefined) continue
        const score = c.profit / (back - now)
        if (score > bestScore) {
          best = c
          bestScore = score
        }
      }
      if (best) {
        money -= best.seed
        p.crop = best
        p.progress = 0
        picks.add(`${best.name}|${rate(best, now) === 1}`)
      }
    }
    const day = Math.floor(now / MINUTES_PER_DAY)
    for (const p of plots) {
      if (p.crop) p.wetUntil = now + wetHoursOf(wet[day]!, p.crop.water) * MINUTES_PER_HOUR
    }
  })
  return { levelDay, money, picks }
}

interface SeasonRow {
  profile: Profile
  biome: Biome
  start: number
  extra: number
  loss: number
  slowShare: number
}

export function table(days: number): SeasonRow[] {
  const rows: SeasonRow[] = []
  for (const profile of PROFILES) {
    const base = run(profile, days, NO_SEASON_BIOME, NO_SEASON_MONTH, false)
    for (const biome of BIOMES) {
      for (const start of START_MONTHS) {
        const r = run(profile, days, biome, start)
        const last = r.levelDay.get(LAST_LADDER_LEVEL) ?? Infinity
        const baseLast = base.levelDay.get(LAST_LADDER_LEVEL) ?? Infinity
        let slow = 0
        for (const [key, v] of r.picks.counts) if (key.endsWith('|false')) slow += v
        rows.push({
          profile,
          biome,
          start,
          extra: last - baseLast,
          loss: 1 - r.money / base.money,
          slowShare: slow / r.picks.total(),
        })
      }
    }
  }
  return rows
}

export function report(days: number): string[] {
  const lines = [
    `| Jogador | Bioma | Começa no mês | Dias a mais até a última cultura | Dinheiro em ${days} d | Plantios abaixo da velocidade cheia |`,
    '|---|---|---|---|---|---|',
  ]
  for (const r of table(days)) {
    lines.push(
      `| ${r.profile.split(' ')[0]} | ${r.biome} | ${r.start} | ${signedFixed(r.extra, 1)} | ` +
        `${signedFixed(-r.loss * 100, 0)} % | ${fixed(r.slowShare * 100, 0)} % |`,
    )
  }
  return lines
}

export function check(): string[] {
  const failures: string[] = []
  // every biome, every month: some unlocked night-long crop grows at full speed, or players who look twice a day
  // lose their crop (found in the first pass: serra winter cost them 30 % of their money)
  const night = CROPS.filter((c) => c.minutes >= NIGHT_CROP_MINUTES).map((c) => c.name)
  for (const biome of BIOMES) {
    for (let month = 1; month <= MONTHS; month++) {
      if (!night.some((n) => speed(n, biome, month) === 1))
        failures.push(`${biome} month ${month}: no full-speed night crop`)
    }
  }
  for (const r of table(DEFAULT_DAYS)) {
    const tag = `${r.profile} ${r.biome} month ${r.start}`
    // A last crop that is never reached cannot be compared: it is a failure, not a pass.
    if (!Number.isFinite(r.extra)) failures.push(`${tag}: never reaches the last crop in ${DEFAULT_DAYS} days`)
    else if (r.extra > MAX_EXTRA_DAYS[r.profile]) failures.push(`${tag}: last crop ${fixed(r.extra, 1)} days later`)
    if (r.loss > MAX_MONEY_LOSS) failures.push(`${tag}: money -${fixed(r.loss * 100, 0)} %`)
  }
  return failures
}

if (isMain(import.meta.url)) {
  const args = scriptArgs()
  if (args.includes('--check')) reportCheck(check())
  else console.log(report(intArg(args, 0, DEFAULT_DAYS)).join('\n'))
}
