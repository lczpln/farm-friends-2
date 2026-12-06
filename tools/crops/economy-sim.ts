/**
 * Daily progression: farming + gathering (wood, stone, fish) + spending (plots, repairs), minute by minute.
 *
 * Compares a player who plays non-stop from 7:00 to 23:00 with a casual one (four 10-minute visits), to check that
 * progress is smooth: the non-stop player may be ahead, but within a set ratio of the casual player. The numbers
 * are in economy-rules.ts. Also tracks the farm level fed by all work and the gathering crafts (levels.md).
 *
 * Usage: pnpm tsx tools/crops/economy-sim.ts [days] [biome]     biome: mata, serra, rio, campo (default mata)
 *        pnpm tsx tools/crops/economy-sim.ts --check
 */
import { isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed, percent } from '../lib/pyFormat'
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
import {
  AWAKE_REGEN,
  BIOME_CRAFT,
  type Biome,
  CAST_MINUTES,
  CRAFTS,
  CRAFT_MAX_LEVEL,
  CRAFT_OF,
  CRAFT_XP_PER_ENERGY,
  CROPS,
  type Craft,
  ENERGY,
  type EnergyAction,
  FAIR_DAILY_LIMIT,
  FAIR_PRICE,
  FISH_CATCH_RATE,
  FISH_VALUE,
  type GatherAction,
  IRON_AXE_LEVEL,
  LEVEL_SCALE,
  MAT_BED,
  MAX_NAP_MINUTES,
  MAX_PLOTS,
  type Material,
  NAP_UNTIL_SHARE,
  NODES,
  PLOTS_PER_LEVEL,
  PLOT_COST_BASE,
  PLOT_COST_GROWTH,
  PLOT_WOOD,
  REGROW_DAYS_BIG,
  REGROW_DAYS_SMALL,
  REPAIRS,
  RESTED_CAP_SPANS,
  RESTED_SHARE_PER_HOUR,
  ROCK_RESPAWN_DAYS,
  SIDE_XP_SHARE,
  SLEEP_REGEN,
  START_PLOTS,
  STONE_PER_ROCK,
  WOOD_BIG,
  WOOD_SMALL,
  craftLevel,
  cropXpPerEnergy,
  levelSpan,
  repairCoins,
} from './economy-rules'
import { type CropRow, WATER_FACTOR } from './ladder'
import { levelFromXp } from './progress'
import { weather } from './sim'

export const DEFAULT_DAYS = 60
const REPORT_DAYS = [1, 3, 7, 14, 30, 60]
/** Rules of --check. */
export const CHECK_DAYS = 60
export const RATIO_DAYS = [3, 7, 14, 30]
export const MAX_LEVEL_RATIO = 2.05 // non-stop level over the casual's (target 2x)
export const CASUAL_LAST_CROP_DAYS = [20, 45] as const
export const MASTER_CRAFT_MIN_DAY_NON_STOP = 10
export const MASTER_CRAFT_DAYS_CASUAL = [14, 45] as const
const SIDE_SHARE_DAY = 14
const NOT_REACHED = '—'

interface Plot {
  crop: CropRow | undefined
  grown: number
  wetUntil: number
}

export interface DaySnapshot {
  level: number
  money: number
  earned: number
  wood: number
  stone: number
  fish: number
  plots: number
  repairs: number
  nap: number
  blocked: number
  xpCrops: number
  xpSide: number
  crafts: Record<Craft, number>
}

/** A gathering node list: the minute each tree or rock is ready again. */
interface NodeGroup {
  ready: number[]
  action: GatherAction
  gain: number
  material: Material
  regrowDays: number
  needsBigAxe: boolean
}

export class Player {
  energy = ENERGY_START_MAX
  money = START_MONEY
  xp = 0
  level = 1
  rested = 0
  wood = 0
  stone = 0
  fish = 0
  plots: Plot[] = Array.from({ length: START_PLOTS }, () => ({ crop: undefined, grown: 0, wetUntil: 0 }))
  readonly nodes: NodeGroup[]
  repairsDone: string[] = []
  extraPlots = 0
  earned = 0
  fairBought: Record<Material, number> = { wood: 0, stone: 0 }
  spentFair = 0
  bed = MAT_BED
  naps = true
  napUntil = 0
  napMinutes = 0
  blockedMinutes = 0 // awake, work waiting, no energy, not napping
  sideXpOn = true
  craftXp: Record<Craft, number> = { pesca: 0, lenha: 0, mineração: 0 }
  xpBySource = { lavoura: 0, fora: 0 }
  protected readonly rng: PyRandom

  constructor(
    readonly sessions: readonly Session[],
    readonly biome: Biome,
    readonly restedOn: boolean,
    seed: number,
  ) {
    this.rng = new PyRandom(seed)
    const [small, big, rocks] = NODES[biome]
    const group = (count: number, action: GatherAction, gain: number, material: Material, regrowDays: number) => ({
      ready: new Array<number>(count).fill(0),
      action,
      gain,
      material,
      regrowDays,
      needsBigAxe: action === 'cut_big',
    })
    this.nodes = [
      group(small, 'cut_small', WOOD_SMALL, 'wood', REGROW_DAYS_SMALL),
      group(big, 'cut_big', WOOD_BIG, 'wood', REGROW_DAYS_BIG),
      group(rocks, 'rock', STONE_PER_ROCK, 'stone', ROCK_RESPAWN_DAYS),
    ]
  }

  // --- hooks (spending-sim.ts overrides these to add tools, workshops and other purchases) ---
  cost(action: EnergyAction): number {
    return ENERGY[action]
  }

  saleValue(crop: CropRow): number {
    return crop.price * crop.units
  }

  /** Awake: AWAKE_REGEN. In bed (night, logged out in bed): SLEEP_REGEN x the bed. */
  regenRate(tod: number): number {
    return this.awake(tod) ? this.awakeRegen() : this.sleepRate()
  }

  awakeRegen(): number {
    return AWAKE_REGEN
  }

  sleepRate(): number {
    return SLEEP_REGEN * this.bed
  }

  canCutBig(): boolean {
    return this.level >= IRON_AXE_LEVEL
  }

  /** Called at 23:59; returns the day's snapshot. */
  endOfDay(): DaySnapshot {
    const crafts = {} as Record<Craft, number>
    for (const craft of CRAFTS) crafts[craft] = craftLevel(this.craftXp[craft])
    return {
      level: this.level,
      money: this.money,
      earned: this.earned,
      wood: this.wood,
      stone: this.stone,
      fish: this.fish,
      plots: this.plots.length,
      repairs: this.repairsDone.length,
      nap: this.napMinutes,
      blocked: this.blockedMinutes,
      xpCrops: this.xpBySource.lavoura,
      xpSide: this.xpBySource.fora,
      crafts,
    }
  }

  // --- helpers ---
  awake(tod: number): boolean {
    return isAwake(this.sessions, tod)
  }

  canFish(): boolean {
    return this.biome === 'rio' || this.repairsDone.includes('ponte')
  }

  /** Work outside farming: craft XP, and a share of farm XP (no rested bonus: rest doubles harvests only). */
  work(action: GatherAction): void {
    const energy = ENERGY[action]
    const craft = CRAFT_OF[action]
    this.craftXp[craft] += CRAFT_XP_PER_ENERGY[craft] * energy
    if (this.sideXpOn) {
      const amount = SIDE_XP_SHARE * energy * cropXpPerEnergy(this.level)
      this.xpBySource.fora += amount
      this.xp += amount
      this.level = levelFromXp(this.xp, LEVEL_SCALE)
    }
  }

  gainXp(amount: number): void {
    this.xpBySource.lavoura += amount
    const bonus = this.restedOn ? Math.min(this.rested, amount) : 0
    this.rested -= bonus
    this.xp += amount + bonus
    this.level = levelFromXp(this.xp, LEVEL_SCALE)
  }

  spend(energy: number): boolean {
    if (this.energy < energy) return false
    this.energy -= energy
    return true
  }

  // --- one minute ---
  tick(minute: number, wetHours: number): void {
    const tod = minute % MINUTES_PER_DAY
    if (minute < this.napUntil) {
      this.nap(minute)
      return
    }
    this.minute(minute, tod, wetHours)
    if (this.awake(tod) && this.energy < this.farmReserve() && this.hasWork(minute)) {
      if (this.naps) this.napUntil = minute + 1 + MAX_NAP_MINUTES
      else this.blockedMinutes += 1
    }
  }

  /** Lying in bed during the day: no actions, the bed's regen, crops keep growing; up when the bar is full. */
  nap(minute: number): void {
    this.napMinutes += 1
    const cap = maxEnergy(this.level)
    this.energy = Math.min(cap, this.energy + this.sleepRate())
    this.grow(minute)
    if (this.energy >= cap * NAP_UNTIL_SHARE) this.napUntil = minute
  }

  /** Something waits for energy: an empty or dry plot, or a tree or rock ready to cut. */
  hasWork(minute: number): boolean {
    if (this.plots.some((p) => !p.crop || p.wetUntil <= minute)) return true
    return this.nodes.some((g) => (!g.needsBigAxe || this.canCutBig()) && g.ready.some((r) => r <= minute))
  }

  grow(minute: number): void {
    for (const p of this.plots) if (p.crop && p.wetUntil > minute) p.grown += 1
  }

  minute(minute: number, tod: number, wetHours: number): void {
    const cap = maxEnergy(this.level)
    if (this.energy < cap) this.energy = Math.min(cap, this.energy + this.regenRate(tod))
    this.grow(minute)
    if (!this.awake(tod)) {
      if (this.restedOn) {
        const restedCap = RESTED_CAP_SPANS * levelSpan(this.level)
        this.rested = Math.min(
          restedCap,
          this.rested + (RESTED_SHARE_PER_HOUR * levelSpan(this.level)) / MINUTES_PER_HOUR,
        )
      }
      return
    }
    let budget = ACTIONS_PER_MINUTE
    budget = this.farm(minute, tod, wetHours, budget)
    this.build()
    this.gather(minute, budget)
  }

  farm(minute: number, tod: number, wetHours: number, budget: number): number {
    for (const p of this.plots) {
      const c = p.crop
      if (c && p.grown >= c.minutes && budget) {
        const value = this.saleValue(c)
        this.money += value
        this.earned += value
        this.gainXp(c.xp)
        p.crop = undefined
        budget -= 1
      }
    }
    for (const p of this.plots) {
      if (p.crop && p.wetUntil <= minute && budget && this.spend(this.cost('water'))) {
        p.wetUntil = minute + wetHours * MINUTES_PER_HOUR * WATER_FACTOR[p.crop.water]
        budget -= 1
      }
    }
    for (const p of this.plots) {
      if (p.crop || budget < 2) continue
      let best: CropRow | undefined
      let bestScore = 0
      for (const c of CROPS) {
        if (c.level > this.level || c.seed > this.money) continue
        const energy = this.cost('plant') + this.cost('water') * wateringsNeeded(c, wetHours)
        const hours = Math.max(
          waitUntilBack(this.sessions, tod, c.minutes) / MINUTES_PER_HOUR,
          energy / (this.awakeRegen() * MINUTES_PER_HOUR),
        )
        if (c.profit / hours > bestScore) {
          best = c
          bestScore = c.profit / hours
        }
      }
      if (!best || !this.spend(this.cost('plant') + this.cost('water'))) break
      this.money -= best.seed
      this.earned -= best.seed
      p.crop = best
      p.grown = 0
      p.wetUntil = minute + wetHours * MINUTES_PER_HOUR * WATER_FACTOR[best.water]
      budget -= 2
    }
    return budget
  }

  build(): void {
    const allowed = Math.min(MAX_PLOTS, START_PLOTS + Math.trunc(this.level * PLOTS_PER_LEVEL))
    while (this.plots.length < allowed) {
      const cost = Math.trunc(PLOT_COST_BASE * PLOT_COST_GROWTH ** this.extraPlots)
      if (this.money < cost || this.wood < PLOT_WOOD || !this.spend(this.cost('till'))) break
      this.money -= cost
      this.wood -= PLOT_WOOD
      this.extraPlots += 1
      this.plots.push({ crop: undefined, grown: 0, wetUntil: 0 })
    }
    // repairs go in order: only the first one not done yet
    const next = REPAIRS.find(([name]) => !this.repairsDone.includes(name))
    if (!next) return
    const [name, level, wood, stone] = next
    const coins = repairCoins(level)
    if (this.level >= level) {
      this.buyAtFair('wood', wood - this.wood, coins)
      this.buyAtFair('stone', stone - this.stone, coins)
    }
    if (this.level >= level && this.wood >= wood && this.stone >= stone && this.money >= coins) {
      this.wood -= wood
      this.stone -= stone
      this.money -= coins
      this.repairsDone.push(name)
    }
  }

  buyAtFair(material: Material, missing: number, keepCoins: number): void {
    const units = Math.min(
      missing,
      FAIR_DAILY_LIMIT - this.fairBought[material],
      Math.floor(Math.max(0, this.money - keepCoins) / FAIR_PRICE[material]),
    )
    if (units <= 0) return
    const cost = units * FAIR_PRICE[material]
    this.money -= cost
    this.spentFair += cost
    this.fairBought[material] += units
    this[material] += units
  }

  farmReserve(): number {
    return this.cost('plant') + this.cost('water') * 2
  }

  gather(minute: number, budget: number): void {
    for (const group of this.nodes) {
      const energy = this.cost(group.action)
      if (group.needsBigAxe && !this.canCutBig()) continue
      const regrow = group.regrowDays * MINUTES_PER_DAY
      group.ready.forEach((ready, i) => {
        if (ready > minute || !budget || this.energy - energy < this.farmReserve()) return
        this.spend(energy)
        this.work(group.action)
        group.ready[i] = minute + regrow
        this[group.material] += group.gain
        budget -= 1
      })
    }
    if (this.canFish()) {
      const casts = Math.trunc(1 / CAST_MINUTES)
      for (let k = 0; k < casts; k++) {
        if (this.energy - this.cost('cast') < this.farmReserve()) break
        this.spend(this.cost('cast'))
        this.work('cast')
        if (this.rng.random() < FISH_CATCH_RATE) {
          this.money += FISH_VALUE
          this.earned += FISH_VALUE
          this.fish += 1
        }
      }
    }
  }
}

type PlayerClass<S extends DaySnapshot> = new (
  sessions: readonly Session[],
  biome: Biome,
  rested: boolean,
  seed: number,
) => SimPlayer<S>

/** What run() needs from a player: one minute at a time, and a snapshot at the end of each day. */
interface SimPlayer<S extends DaySnapshot> {
  fairBought: Record<Material, number>
  tick(minute: number, wetHours: number): void
  endOfDay(): S
}

export function run<S extends DaySnapshot = DaySnapshot>(
  sessions: readonly Session[],
  days: number,
  biome: Biome = 'mata',
  rested = true,
  seed = 1,
  playerClass: PlayerClass<S> = Player as unknown as PlayerClass<S>,
): S[] {
  const rng = new PyRandom(seed)
  const wet = weather(rng, days + 1)
  const p = new playerClass(sessions, biome, rested, seed)
  const daysOut: S[] = []
  for (let minute = 0; minute < days * MINUTES_PER_DAY; minute++) {
    p.tick(minute, wet[Math.floor(minute / MINUTES_PER_DAY)]!)
    if (minute % MINUTES_PER_DAY === MINUTES_PER_DAY - 1) {
      p.fairBought = { wood: 0, stone: 0 }
      daysOut.push(p.endOfDay())
    }
  }
  return daysOut
}

const LAST_CROP_LEVEL = CROPS[CROPS.length - 1]!.level

/** First day (1-based) the player reached the last crop's level. */
export function lastCropDay(daysOut: readonly DaySnapshot[]): number | undefined {
  const i = daysOut.findIndex((d) => d.level >= LAST_CROP_LEVEL)
  return i < 0 ? undefined : i + 1
}

export function sideShare(day: DaySnapshot): number {
  return day.xpSide / (day.xpSide + day.xpCrops)
}

export function craftDay(daysOut: readonly DaySnapshot[], craft: Craft, level: number): number | undefined {
  const i = daysOut.findIndex((d) => d.crafts[craft] >= level)
  return i < 0 ? undefined : i + 1
}

const dayText = (day: number | undefined): string => (day === undefined ? NOT_REACHED : String(day))
const pyValue = (day: number | undefined): string => (day === undefined ? 'None' : String(day))

export function report(days: number, biome: Biome, rested = true): string[] {
  const a = run(ALL_DAY, days, biome, rested)
  const c = run(CASUAL, days, biome, rested)
  const lines = [
    `\n## bioma ${biome}, descanso ${rested ? 'ligado' : 'desligado'}`,
    '| Dia | Nível (todo dia / casual) | Razão | Réis no bolso | Canteiros | Consertos | Madeira / pedra (todo dia) |',
    '|---|---|---|---|---|---|---|',
  ]
  for (const d of REPORT_DAYS) {
    if (d > days) continue
    const x = a[d - 1]!
    const y = c[d - 1]!
    lines.push(
      `| ${d} | ${x.level} / ${y.level} | ${fixed(x.level / y.level, 1)}× | ${x.money} / ${y.money} | ` +
        `${x.plots} / ${y.plots} | ${x.repairs} / ${y.repairs} | ${x.wood} / ${x.stone} |`,
    )
  }
  lines.push(
    `último cultivo (nível ${LAST_CROP_LEVEL}) liberado no dia: ` +
      `{'todo dia': ${pyValue(lastCropDay(a))}, 'casual': ${pyValue(lastCropDay(c))}}`,
  )
  const side = SIDE_SHARE_DAY - 1
  lines.push(
    `XP de fora da lavoura no dia ${SIDE_SHARE_DAY}: ${percent(sideShare(a[side]!))} (todo dia) / ` +
      `${percent(sideShare(c[side]!))} (casual)`,
  )
  lines.push('| Ofício | Nível 5 no dia (todo dia / casual) | Nível 10 no dia (todo dia / casual) |', '|---|---|---|')
  for (const craft of CRAFTS) {
    lines.push(
      `| ${craft} | ${dayText(craftDay(a, craft, 5))} / ${dayText(craftDay(c, craft, 5))} | ` +
        `${dayText(craftDay(a, craft, 10))} / ${dayText(craftDay(c, craft, 10))} |`,
    )
  }
  return lines
}

/** Level ratio non-stop / casual on the RATIO_DAYS; returns the broken rules. */
export function checkLevelRatio(a: readonly DaySnapshot[], c: readonly DaySnapshot[]): string[] {
  const failures: string[] = []
  for (const d of RATIO_DAYS) {
    const ratio = a[d - 1]!.level / c[d - 1]!.level
    if (ratio > MAX_LEVEL_RATIO)
      failures.push(`day ${d}: non-stop player is ${fixed(ratio, 1)}x the casual's level (target ≤ 2x)`)
  }
  return failures
}

export function checkCasualLastCrop(c: readonly DaySnapshot[]): string[] {
  const day = lastCropDay(c)
  const [min, max] = CASUAL_LAST_CROP_DAYS
  return day !== undefined && day >= min && day <= max
    ? []
    : [`casual unlocks the last crop on day ${pyValue(day)} (target ${min}–${max})`]
}

export function check(): string[] {
  const a = run(ALL_DAY, CHECK_DAYS)
  const c = run(CASUAL, CHECK_DAYS)
  const failures = [...checkLevelRatio(a, c), ...checkCasualLastCrop(c)]
  for (const [biome, craft] of Object.entries(BIOME_CRAFT) as [Biome, Craft][]) {
    const fast = craftDay(run(ALL_DAY, CHECK_DAYS, biome), craft, CRAFT_MAX_LEVEL)
    const slow = craftDay(run(CASUAL, CHECK_DAYS, biome), craft, CRAFT_MAX_LEVEL)
    if (fast === undefined || fast < MASTER_CRAFT_MIN_DAY_NON_STOP)
      failures.push(`${biome}: non-stop masters ${craft} on day ${dayText(fast)} (target ≥ 10)`)
    const [min, max] = MASTER_CRAFT_DAYS_CASUAL
    if (slow === undefined || slow < min || slow > max)
      failures.push(`${biome}: casual masters ${craft} on day ${dayText(slow)} (${min}–${max})`)
  }
  return failures
}

if (isMain(import.meta.url)) {
  const args = scriptArgs()
  if (args.includes('--check')) reportCheck(check())
  else {
    const days = args[0] !== undefined ? Number(args[0]) : DEFAULT_DAYS
    const biome = (args[1] ?? 'mata') as Biome
    console.log([...report(days, biome, false), ...report(days, biome, true)].join('\n'))
  }
}
