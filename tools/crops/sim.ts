/**
 * Simulates player types farming the crop ladder, to test the balance (docs/design/crops-balance.md, section 4).
 *
 * Model: real-time growth that only runs while the plot is wet; every check-in the player harvests, sells, waters
 * every plot and replants each empty plot with the crop that pays the most money per hour *until the check-in where
 * they can harvest it* (a player who knows when they will be back). Weather sets how long a watering lasts each day
 * (6–36 h, times the crop's water factor). Level curve from the old game: total XP for level L = (L^3 + 4L) x 8, with rested XP (time
 * away doubles harvest XP until the pool runs out, as the game does).
 *
 * Usage: pnpm tsx tools/crops/sim.ts [days] [level_scale]   |   pnpm tsx tools/crops/sim.ts --check
 */
import { Counter } from '../lib/counter'
import { intArg, isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed } from '../lib/pyFormat'
import { PyRandom } from '../lib/pyRandom'
import { type CropRow, WATER_FACTOR, build } from './ladder'
import { LEVEL_SCALE, RestedPool, levelFromXp, plotsFor } from './progress'

export const CROPS = build()
export const DEFAULT_DAYS = 90
export const START_MONEY = 50
export const MINUTES_PER_DAY = 1440
const MINUTES_PER_HOUR = 60
/** Weather: one full watering lasts this many hours on a day, drawn evenly. */
export const WET_HOURS_RANGE = [6, 36] as const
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

export function run(profile: string, days: number, levelScale = LEVEL_SCALE, seed = 1, rested = true): SimResult {
  const rng = new PyRandom(seed)
  const checks = checkIns(profile, days)
  let money = START_MONEY
  let xp = 0
  let level = 1
  const plots: Plot[] = []
  const picks = new Counter<string>()
  const picksByBand = new Map<number, Counter<string>>()
  const levelDay = new Map<number, number>([[1, 0]])
  const wetHoursByDay = weather(rng, days + 2)
  const pool = new RestedPool(levelScale)
  checks.forEach((now, idx) => {
    if (rested) pool.see(now, level)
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
        xp += rested ? pool.harvest(c.xp) : c.xp
        p.crop = undefined
      }
    }
    const newLevel = levelFromXp(xp, levelScale)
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
      if (p.crop) p.wetUntil = now + wetHoursByDay[day]! * MINUTES_PER_HOUR * WATER_FACTOR[p.crop.water]
    }
  })
  return { money, level, levelDay, picks, picksByBand }
}

function sortedBands(r: SimResult): [number, Counter<string>][] {
  return [...r.picksByBand.entries()].sort((a, b) => a[0] - b[0])
}

export function report(days: number, levelScale: number): string[] {
  const lines: string[] = []
  const usedSomewhere = new Set<string>()
  for (const profile of Object.keys(PROFILES)) {
    const r = run(profile, days, levelScale)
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

/** The balance rules (the default 90-day run at the proposed curve). Returns the broken ones. */
export function check(): string[] {
  const failures: string[] = []
  const order = new Map(CROPS.map((c, i) => [c.name, i]))
  const used = new Set<string>()
  const last = CROPS[CROPS.length - 1]!.level
  for (const profile of Object.keys(PROFILES)) {
    const r = run(profile, DEFAULT_DAYS)
    for (const name of r.picks.counts.keys()) used.add(name)
    // progression: until the last unlock, the average ladder step planted rises band by band
    const avg = sortedBands(r)
      .filter(([band]) => band <= last)
      .map(([, cnt]) => {
        let sum = 0
        for (const [n, v] of cnt.counts) sum += order.get(n)! * v
        return sum / cnt.total()
      })
    if (!avg.every((a, i) => i === 0 || a >= avg[i - 1]!))
      failures.push(`${profile}: planting goes back down the ladder ${avg.join(', ')}`)
    if (!r.levelDay.has(last)) failures.push(`${profile}: never unlocks the last crop in ${DEFAULT_DAYS} days`)
  }
  if (!CROPS.every((c) => used.has(c.name))) failures.push('some crop is never worth planting')
  return failures
}

if (isMain(import.meta.url)) {
  const args = scriptArgs()
  if (args.includes('--check')) reportCheck(check())
  else {
    const scaleText = args[1]
    const scale = scaleText !== undefined && /^\d/.test(scaleText) ? Number(scaleText) : LEVEL_SCALE
    console.log(report(intArg(args, 0, DEFAULT_DAYS), scale).join('\n'))
  }
}
