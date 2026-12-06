/**
 * Energy balance: simulates a player who farms all day without stopping, and a casual one, minute by minute.
 *
 * Each awake minute the player harvests what is ready (free), waters dry plots and replants empty ones, paying the
 * action costs in energy. Energy regenerates in real time: 0.5 per minute awake, 1 per minute x bed while asleep
 * (Lucas, 2026-12-06; naps count); at night the all-day player sleeps in bed. A plot is worth replanting with the
 * crop that pays most per "real cost" of a cycle: the longer of its growth time and the time it takes to regenerate
 * the energy it costs.
 *
 * Usage: pnpm tsx tools/crops/energy-sim.ts            compares the cost sets in COST_SETS
 *        pnpm tsx tools/crops/energy-sim.ts --table    prints réis and XP per energy for each crop (proposed costs)
 *        pnpm tsx tools/crops/energy-sim.ts --check    asserts the energy rules with the proposed costs
 */
import { isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed, floatText } from '../lib/pyFormat'
import { PyRandom } from '../lib/pyRandom'
import {
  ACTIONS_PER_MINUTE,
  ALL_DAY,
  CASUAL,
  ENERGY_START_MAX,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  type Session,
  START_MONEY,
  isAwake,
  maxEnergy,
  waitUntilBack,
  wateringsNeeded,
} from './day'
import { ENERGY_COST, ENERGY_REGEN_ASLEEP_PER_MINUTE, ENERGY_REGEN_AWAKE_PER_MINUTE } from '@ff2/shared'
import { GAME_CROPS } from './game-crops'
import { type CropRow, WATER_FACTOR } from './ladder'
import { Progress, plotsFor } from './progress'
import { weather } from './sim'

const CROPS = GAME_CROPS
export const DAYS = 7
export const BED_MULTIPLIER = 1.0 // first bed (mat 1.1x later); 1.0 keeps the test conservative
export const SLEEP_REGEN_PER_MIN = ENERGY_REGEN_ASLEEP_PER_MINUTE // asleep (logged out in bed), before the bed

/** regen = energy per minute while awake; till is paid once, when a new plot is opened. */
export interface CostSet {
  plant: number
  water: number
  till: number
  regen: number
}

const OLD = 'antigo (plantar 6, regar 2)'
export const PROPOSED = 'proposta (plantar 2, regar 1)'
export const COST_SETS: Readonly<Record<string, CostSet>> = {
  [OLD]: { plant: 6, water: 2, till: 4, regen: 0.5 },
  'metade (plantar 3, regar 1)': { plant: 3, water: 1, till: 3, regen: 0.5 },
  [PROPOSED]: { ...ENERGY_COST, regen: ENERGY_REGEN_AWAKE_PER_MINUTE }, // the game's costs
  'mínima (plantar 1, regar 1)': { plant: 1, water: 1, till: 1, regen: 0.5 },
}
export const TYPICAL_WET_HOURS = 18
/** A full bar must last between these many minutes of non-stop farming. */
export const FULL_BAR_MINUTES = [45, 180] as const
const REPORT_DAYS = [0, 2, 6]

interface DayStats {
  money: number
  xp: number
  actions: number
  energySpent: number
}

interface DailyReport extends DayStats {
  level: number
  blocked: number // share of awake minutes with work waiting and no energy
}

interface EnergyPlot {
  crop: CropRow | undefined
  grown: number
  wetUntil: number
}

interface EnergyResult {
  firstEmpty: number | undefined
  daily: DailyReport[]
}

const emptyStats = (): DayStats => ({ money: 0, xp: 0, actions: 0, energySpent: 0 })

export function run(costs: CostSet, sessions: readonly Session[], days = DAYS, seed = 1): EnergyResult {
  const rng = new PyRandom(seed)
  const wetByDay = weather(rng, days + 1)
  const regenPerHour = costs.regen * MINUTES_PER_HOUR
  let energy = ENERGY_START_MAX
  let money = START_MONEY
  const progress = new Progress()
  let level = 1
  const plots: EnergyPlot[] = []
  let awakeMinutes = 0
  let blockedMinutes = 0
  let firstEmpty: number | undefined
  const daily: DailyReport[] = []
  let dayStats = emptyStats()
  for (let minute = 0; minute < days * MINUTES_PER_DAY; minute++) {
    const day = Math.floor(minute / MINUTES_PER_DAY)
    const tod = minute % MINUTES_PER_DAY
    const awake = isAwake(sessions, tod)
    // regen: awake rate while playing, bed rate while away (both players log out in bed)
    const rate = awake ? costs.regen : SLEEP_REGEN_PER_MIN * BED_MULTIPLIER
    energy = Math.min(maxEnergy(level), energy + rate)
    // growth: one minute while wet
    for (const p of plots) if (p.crop && p.wetUntil > minute) p.grown += 1
    if (awake) {
      progress.see(minute)
      awakeMinutes += 1
      let budget = ACTIONS_PER_MINUTE
      let wantedButBroke = false
      // harvest (free)
      for (const p of plots) {
        const c = p.crop
        if (c && p.grown >= c.minutes && budget) {
          const gained = progress.harvest(c.xp)
          money += c.price * c.units
          dayStats.money += c.price * c.units
          dayStats.xp += gained
          p.crop = undefined
          budget -= 1
          dayStats.actions += 1
        }
      }
      level = progress.level
      // open new plots (till once)
      while (plots.length < plotsFor(level)) {
        if (energy < costs.till) {
          wantedButBroke = true
          break
        }
        energy -= costs.till
        dayStats.energySpent += costs.till
        plots.push({ crop: undefined, grown: 0, wetUntil: 0 })
      }
      // water dry plots
      for (const p of plots) {
        if (p.crop && p.wetUntil <= minute && budget) {
          if (energy < costs.water) {
            wantedButBroke = true
            break
          }
          energy -= costs.water
          dayStats.energySpent += costs.water
          p.wetUntil = minute + wetByDay[day]! * MINUTES_PER_HOUR * WATER_FACTOR[p.crop.water]
          budget -= 1
          dayStats.actions += 1
        }
      }
      // replant empty plots, then water them
      for (const p of plots) {
        if (p.crop || budget < 2) continue
        let best: CropRow | undefined
        let bestScore = 0
        for (const c of CROPS) {
          if (c.level > level || c.seed > money) continue
          const cycleEnergy = costs.plant + costs.water * wateringsNeeded(c, wetByDay[day]!)
          const growHours = Math.max(c.minutes, waitUntilBack(sessions, tod, c.minutes)) / MINUTES_PER_HOUR
          const realHours = Math.max(growHours, cycleEnergy / regenPerHour)
          const score = c.profit / realHours
          if (score > bestScore) {
            best = c
            bestScore = score
          }
        }
        if (!best) continue
        if (energy < costs.plant + costs.water) {
          wantedButBroke = true
          break
        }
        energy -= costs.plant + costs.water
        dayStats.energySpent += costs.plant + costs.water
        money -= best.seed
        dayStats.money -= best.seed
        p.crop = best
        p.grown = 0
        p.wetUntil = minute + wetByDay[day]! * MINUTES_PER_HOUR * WATER_FACTOR[best.water]
        budget -= 2
        dayStats.actions += 2
      }
      if (wantedButBroke) {
        blockedMinutes += 1
        if (firstEmpty === undefined) firstEmpty = minute - sessions[0]![0]
      }
    }
    if (tod === MINUTES_PER_DAY - 1) {
      daily.push({ ...dayStats, level, blocked: blockedMinutes / Math.max(1, awakeMinutes) })
      dayStats = emptyStats()
      awakeMinutes = 0
      blockedMinutes = 0
    }
  }
  return { firstEmpty, daily }
}

export function report(): string[] {
  const lines: string[] = []
  for (const [name, costs] of Object.entries(COST_SETS)) {
    lines.push(
      `\n## ${name}, regen ${costs.regen}/min awake, ${floatText(SLEEP_REGEN_PER_MIN * BED_MULTIPLIER)}/min asleep`,
    )
    const players: [string, readonly Session[]][] = [
      ['o dia todo (7h–23h)', ALL_DAY],
      ['casual (4 visitas de 10 min)', CASUAL],
    ]
    for (const [label, sessions] of players) {
      const r = run(costs, sessions)
      const fe = r.firstEmpty
      lines.push(`${label}: energia acaba pela 1ª vez após ${fe === undefined ? 'nunca' : `${fe} min`}`)
      for (const i of REPORT_DAYS) {
        const d = r.daily[i]!
        lines.push(
          `  dia ${i + 1}: nível ${d.level}, lucro ${d.money} réis, ${d.xp} XP, ` +
            `${d.actions} ações, ${fixed(d.energySpent, 0)} energia, sem energia ${fixed(d.blocked * 100, 0)}% do tempo`,
        )
      }
    }
  }
  return lines
}

export function energyTable(): string[] {
  const costs = COST_SETS[PROPOSED]!
  const lines = ['| Crop | Energy per cycle | Réis per energy | XP per energy |', '|---|---|---|---|']
  for (const c of CROPS) {
    const e = costs.plant + costs.water * wateringsNeeded(c, TYPICAL_WET_HOURS)
    lines.push(`| ${c.name} | ${e} | ${fixed(c.profit / e, 0)} | ${fixed(c.xp / e, 1)} |`)
  }
  return lines
}

export function check(): string[] {
  const failures: string[] = []
  const costs = COST_SETS[PROPOSED]!
  const allDay = run(costs, ALL_DAY)
  const casual = run(costs, CASUAL)
  const [minBar, maxBar] = FULL_BAR_MINUTES
  if (casual.firstEmpty !== undefined) failures.push('a casual player must never run out of energy farming')
  const allDayEmpty = allDay.firstEmpty ?? Infinity
  if (allDayEmpty < minBar) failures.push('a full bar must last at least 45 minutes of non-stop farming')
  if (allDayEmpty > maxBar) failures.push('energy must still pace a player who farms non-stop')
  const old = run(COST_SETS[OLD]!, ALL_DAY)
  if (!((old.firstEmpty ?? Infinity) < allDayEmpty)) failures.push('the proposal must spend less than the old costs')
  return failures
}

if (isMain(import.meta.url)) {
  const args = scriptArgs()
  if (args.includes('--table')) console.log(energyTable().join('\n'))
  else if (args.includes('--check')) reportCheck(check())
  else console.log(report().join('\n'))
}
