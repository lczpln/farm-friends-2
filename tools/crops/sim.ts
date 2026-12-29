/**
 * Simulates player types farming the crop ladder, to test the balance (docs/design/crops-balance.md, section 4).
 *
 * Model: real-time growth that only runs while the plot is wet; every check-in the player harvests, sells, waters
 * every plot and replants each empty plot with the crop that pays the most money per hour *until the check-in where
 * they can harvest it* (a player who knows when they will be back). Weather sets how long a watering lasts each day
 * (24–36 h, the stretch scaled by the crop's water need, #302). Crops, the Nível curve and rested XP are the
 * game's own (@ff2/shared, via game-crops.ts and progress.ts).
 *
 * Usage: pnpm exec tsx tools/crops/sim.ts [days]   |   pnpm exec tsx tools/crops/sim.ts --check
 */
import { Counter } from '../lib/counter'
import { intArg, isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed } from '../lib/pyFormat'
import { PyRandom } from '../lib/pyRandom'
import { GAME_CROPS, LAST_LADDER_LEVEL } from './game-crops'
import { type CropRow, wetHoursOf } from './ladder'
import { Progress, plotsFor } from './progress'

export const CROPS = GAME_CROPS
export const DEFAULT_DAYS = 90
export const START_MONEY = 50
export const MINUTES_PER_DAY = 1440
const MINUTES_PER_HOUR = 60
/** Weather: one full watering lasts this many hours on a day, drawn evenly. */
export const WET_HOURS_RANGE = [24, 36] as const
const LEVEL_MARKS = [5, 10, 15, 20, 25, 30, 36]
const LEVEL_BAND = 10
const TOP_PICKS = 3

/** Check-in minutes of the day from start to end hour (inclusive), one every `everyMin`. */
function sessions(startH: number, endH: number, everyMin: number): number[] {
  const out: number[] = []
  for (let t = startH * MINUTES_PER_HOUR; t <= endH * MINUTES_PER_HOUR; t += everyMin) out.push(t)
  return out
}

/** Minutes of the day (BRT) when each player type opens the game. */
export const PROFILES: Readonly<Record<string, readonly number[]>> = {
  'ativo (3 sessões, olha a cada 2 min)': [
    ...sessions(7.5, 8, 2),
    ...sessions(12.5, 13, 2),
    ...sessions(19.5, 21.5, 2),
  ],
  'casual (4 olhadas/dia)': [7.5 * 60, 12.5 * 60, 19 * 60, 22.5 * 60],
  'mínimo (2 olhadas/dia)': [8 * 60, 21 * 60],
}

export interface Plot {
  crop: CropRow | undefined
  progress: number // minutes grown
  wetUntil: number
  last: number // minute of the last update
}

export interface SimResult {
  money: number
  level: number
  levelDay: Map<number, number>
  picks: Counter<string>
  picksByBand: Map<number, Counter<string>>
}

/** Every check-in minute of a profile over `days`. */
export function checkIns(profile: string, days: number): number[] {
  const minutes = PROFILES[profile]
  if (!minutes) throw new Error(`unknown profile ${profile}`)
  const out: number[] = []
  for (let d = 0; d < days; d++) for (const m of minutes) out.push(d * MINUTES_PER_DAY + m)
  return out
}

/** Hours one watering lasts on each day, drawn once per run. */
export function weather(rng: PyRandom, days: number): number[] {
  return Array.from({ length: days }, () => rng.uniform(...WET_HOURS_RANGE))
}

/** Records the day each level was first reached. */
export function markLevels(levelDay: Map<number, number>, from: number, to: number, now: number): void {
  for (let lv = from + 1; lv <= to; lv++) if (!levelDay.has(lv)) levelDay.set(lv, now / MINUTES_PER_DAY)
}

export function addPlots(plots: Plot[], level: number, now: number): void {
  while (plots.length < plotsFor(level)) plots.push({ crop: undefined, progress: 0, wetUntil: 0, last: now })
}

export function run(profile: string, days: number, seed = 1): SimResult {
  const rng = new PyRandom(seed)
  const checks = checkIns(profile, days)
  let money = START_MONEY
  const progress = new Progress()
  let level = 1
  const plots: Plot[] = []
  const picks = new Counter<string>()
  const picksByBand = new Map<number, Counter<string>>()
  const levelDay = new Map<number, number>([[1, 0]])
  const wetHoursByDay = weather(rng, days + 2)
  checks.forEach((now, idx) => {
    progress.see(now)
    // 1. grow every plot from its last update to now, only while wet
    for (const p of plots) {
      if (p.crop) p.progress += Math.max(0, Math.min(now, p.wetUntil) - p.last)
      p.last = now
    }
    // 2. harvest + sell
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
    // 3. replant: best money per hour until the check-in where it can be harvested
    const future = checks.slice(idx + 1)
    for (const p of plots) {
      if (p.crop) continue
      let best: CropRow | undefined
      let bestScore = 0
      for (const c of CROPS) {
        if (c.level > level || c.seed > money) continue
        const ready = now + c.minutes
        const back = future.find((t) => t >= ready)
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
        picks.add(best.name)
        const band = Math.floor((level - 1) / LEVEL_BAND) * LEVEL_BAND + 1
        if (!picksByBand.has(band)) picksByBand.set(band, new Counter())
        picksByBand.get(band)!.add(best.name)
      }
    }
    // 4. water every plot
    const day = Math.floor(now / MINUTES_PER_DAY)
    for (const p of plots) {
      if (p.crop) p.wetUntil = now + wetHoursOf(wetHoursByDay[day]!, p.crop.water) * MINUTES_PER_HOUR
    }
  })
  return { money, level, levelDay, picks, picksByBand }
}

function sortedBands(r: SimResult): [number, Counter<string>][] {
  return [...r.picksByBand.entries()].sort((a, b) => a[0] - b[0])
}

export function report(days: number): string[] {
  const lines: string[] = []
  const usedSomewhere = new Set<string>()
  for (const profile of Object.keys(PROFILES)) {
    const r = run(profile, days)
    for (const name of r.picks.counts.keys()) usedSomewhere.add(name)
    lines.push(`\n## ${profile}: após ${days} dias nível ${r.level}, ${r.money} réis`)
    const marks = LEVEL_MARKS.filter((lv) => r.levelDay.has(lv))
    lines.push('dias até o nível: ' + marks.map((lv) => `${lv}: ${fixed(r.levelDay.get(lv)!, 1)}`).join(', '))
    for (const [band, cnt] of sortedBands(r)) {
      const total = cnt.total()
      const top = cnt
        .mostCommon(TOP_PICKS)
        .map(([n, v]) => `${n} ${Math.floor((v * 100) / total)}%`)
        .join(', ')
      lines.push(`níveis ${band}-${band + LEVEL_BAND - 1}: ${top}`)
    }
  }
  const never = CROPS.filter((c) => !usedSomewhere.has(c.name)).map((c) => c.name)
  lines.push(`\nculturas que nenhum jogador escolheu: ${never.join(', ') || 'nenhuma'}`)
  return lines
}

/** The longest time away tried when looking for each crop's use: half a day, well past the slowest crop (cropsWithoutUse). */
const LONGEST_AWAY_MINUTES = MINUTES_PER_DAY / 2

/**
 * Crops that are never the best seed to plant, for any Nível and any time until the player comes back: by réis, by XP,
 * nor for who wants both, which is what the balanced ones are for (Lucas 2026-12-29). The player types above only look
 * for réis at a few hours, so they cannot tell a fast or an XP crop's use (#324).
 */
export function cropsWithoutUse(): string[] {
  const best = new Set<string>()
  const lastLevel = Math.max(...CROPS.map((crop) => crop.level))
  for (let level = 1; level <= lastLevel; level++) {
    const unlocked = CROPS.filter((crop) => crop.level <= level)
    for (let minutes = 1; minutes <= LONGEST_AWAY_MINUTES; minutes++) {
      const ripe = unlocked.filter((crop) => crop.minutes <= minutes)
      if (ripe.length === 0) continue
      const topProfit = Math.max(...ripe.map((crop) => crop.profit))
      const topXp = Math.max(...ripe.map((crop) => crop.xp))
      /** The best for a wish; of two as good, the one that leaves more réis. */
      const pick = (wish: (crop: (typeof ripe)[number]) => number): string =>
        ripe.reduce((a, b) => (wish(b) > wish(a) || (wish(b) === wish(a) && b.profit > a.profit) ? b : a)).name
      best.add(pick((crop) => crop.profit))
      best.add(pick((crop) => crop.xp))
      best.add(pick((crop) => Math.min(crop.profit / topProfit, crop.xp / topXp)))
    }
  }
  return CROPS.filter((crop) => !best.has(crop.name)).map((crop) => crop.name)
}

/** The balance rules (the default 90-day run at the proposed curve). Returns the broken ones. */
export function check(): string[] {
  const failures: string[] = []
  const order = new Map(CROPS.map((c, i) => [c.name, i]))
  for (const profile of Object.keys(PROFILES)) {
    const r = run(profile, DEFAULT_DAYS)
    // progression: until the last unlock, the average ladder step planted rises band by band
    const avg = sortedBands(r)
      .filter(([band]) => band <= LAST_LADDER_LEVEL)
      .map(([, cnt]) => {
        let sum = 0
        for (const [n, v] of cnt.counts) sum += order.get(n)! * v
        return sum / cnt.total()
      })
    if (!avg.every((a, i) => i === 0 || a >= avg[i - 1]!))
      failures.push(`${profile}: planting goes back down the ladder ${avg.join(', ')}`)
    if (!r.levelDay.has(LAST_LADDER_LEVEL))
      failures.push(`${profile}: never unlocks the last crop in ${DEFAULT_DAYS} days`)
  }
  const useless = cropsWithoutUse()
  if (useless.length > 0) failures.push(`never worth planting: ${useless.join(', ')}`)
  return failures
}

if (isMain(import.meta.url)) {
  const args = scriptArgs()
  if (args.includes('--check')) reportCheck(check())
  else {
    console.log(report(intArg(args, 0, DEFAULT_DAYS)).join('\n'))
  }
}
