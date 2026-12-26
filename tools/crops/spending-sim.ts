/**
 * economy-sim.ts plus everything to buy beyond plots and repairs (items-catalogue.ts, docs/design/economy-balance.md).
 *
 * Same two players (non-stop 7:00-23:00, casual four 10-minute visits), same farming, gathering and repairs. On top:
 * tools by tier (less energy, big trees), beds (sleep regen x bed; the non-stop player naps when out of energy),
 * animals with shelters and feed, fruit trees, workshops and their slots (food workshops sell processed crops for
 * more), and village donations as the endless sink. The player buys the next thing as soon as it is unlocked and
 * they still keep a seed reserve.
 *
 * Usage: pnpm tsx tools/crops/spending-sim.ts [days] [biome]    prints the tables of economy-balance.md section 3
 *        pnpm tsx tools/crops/spending-sim.ts --check            asserts the economy rules
 */
import { MONJOLO, DAY_MS, inFruitSeason, FRUIT_OFF_MULTIPLIER, type FruitTree } from '@ff2/shared'
import { isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed, floatText, grouped } from '../lib/pyFormat'
import { ALL_DAY, CASUAL, MINUTES_PER_DAY, MINUTES_PER_HOUR, type Session } from './day'
import { type Biome, type EnergyAction, REPAIR_STEPS } from './economy-rules'
import { type DaySnapshot, Player, checkCasualLastCrop, checkLevelRatio, run } from './economy-sim'
import * as cat from './items-catalogue'
import type { CropRow } from './ladder'

export const RESERVE_DAYS = 0.5 // coins kept back for seeds before buying anything (days of income at the level)
export const DONATE_KEEP_DAYS = 2 // with donations on, the player keeps this many days of own income, donates the rest
export const INCOME_WINDOW = 3 // days averaged for "own income"
export const CHECK_DAYS = 60
export const POCKET_DAYS = [7, 14, 30] as const
/** Days of own income the player may keep in the pocket on those days (finite sinks only). */
export const POCKET_LIMIT: Readonly<Record<(typeof POCKET_DAYS)[number], number>> = { 7: 3, 14: 4, 30: 8 }
export const MAX_DAYS_WITHOUT_PURCHASE = 4 // (3 before the #145 late crops; Lucas 2026-12-16: start hard, loosen later) casual, until day 30
const GAP_UNTIL_DAY = 30
const DEFAULT_DAYS = 30
const REPORT_DAYS = [1, 3, 7, 14, 30, 60]
const DONATION_REPORT_DAYS = [3, 7, 14, 30, 60]
const HOURS_PER_DAY = 24
const TOOL_ENERGY = 5 // index of the energy factor in a tool tier

export interface SpendSnapshot extends DaySnapshot {
  side: number
  processing: number
  spentBy: Record<string, number>
  income: number
  spent: number
  donated: number
  tier: number
  herd: number
  trees: number
  bed: number
  tools: number
  lastBuy: number
  buysToday: number
}

/** Workshop level by name: the repairs that open one, then the workshops of the catalogue. */
const WORKSHOP_LEVEL = new Map<string, number>([
  ...REPAIR_STEPS.map((step) => [step.name, step.level] as const),
  ...cat.WORKSHOPS.map(([name, level]) => [name, level] as const),
])
/** Goals in the order the player wants them: level, then price. */
const GOALS = cat.goals().sort((a, b) => a.level - b.level || a.coins - b.coins)
const FOOD_SHOPS = [...new Set(Object.values(cat.PROCESSING))]

export class Spender extends Player {
  donate = true
  toolTier: Record<cat.ToolId, number> = { enxada: 0, regador: 0, machado: 0, picareta: 0, vara: 0 }
  owned = new Set<string>() // goal names bought
  shelterCap = new Array<number>(cat.ANIMALS.length).fill(0)
  herd = new Array<number>(cat.ANIMALS.length).fill(0)
  trees = new Map<FruitTree, number>() // A small mixed orchard. Next ripe day by species.
  workshops = new Set<string>()
  slots = new Map<string, number>() // food workshop -> slots
  private millReady?: number
  private millValue = 0
  private minuteNow = 0
  processedToday = new Map<string, number>()
  upkeep = 0
  spent = 0 // réis spent on catalogue goods (not seeds, plots or repairs)
  spentBy: Record<string, number> = {}
  sideIncome = 0 // animals + fruit trees, net of feed and upkeep
  processingBonus = 0 // extra réis from selling crops processed
  purchaseDays: number[] = []
  donated = 0
  dailyEarned: number[] = []
  wasAwake = false
  day = 0
  readonly firstSession: number

  constructor(sessions: readonly Session[], biome: Biome, rested: boolean, seed: number) {
    super(sessions, biome, rested, seed)
    this.firstSession = Math.min(...sessions.map(([a]) => a))
  }

  // --- hooks into Player ---
  override cost(action: EnergyAction): number {
    const base = super.cost(action)
    for (const tool of cat.TOOL_IDS) {
      if (cat.TOOL_ACTIONS[tool].includes(action)) return base * cat.TOOL_TIERS[this.toolTier[tool]]![TOOL_ENERGY]
    }
    return base
  }

  override canCutBig(): boolean {
    return this.toolTier.machado >= 1
  }

  override saleValue(crop: CropRow): number {
    const value = super.saleValue(crop)
    const shop = cat.PROCESSING[crop.name]
    if (!shop || !this.hasWorkshop(shop)) return value
    // The monjolo takes one harvest when free. Sell surplus corn raw and collect only on a visit.
    if (shop === 'monjolo') {
      if (this.millReady !== undefined || crop.units < MONJOLO.units) return value
      this.millReady = this.minuteNow + MONJOLO.hours * MINUTES_PER_HOUR
      this.millValue = MONJOLO.units * crop.price
      return value - this.millValue
    }
    // The first output of that workshop sets the pace.
    const output = cat.WORKSHOP_OUTPUTS.find(([, workshop]) => workshop.toLowerCase() === shop)!
    const capacity = ((this.slots.get(shop) ?? 1) * HOURS_PER_DAY) / output[3]
    const done = this.processedToday.get(shop) ?? 0
    const units = Math.min(crop.units, Math.max(0, capacity - done))
    this.processedToday.set(shop, done + units)
    const bonus = units * crop.price * (cat.FOOD_MARKUP - 1)
    this.processingBonus += bonus
    return value + bonus
  }

  override tick(minute: number, wetHours: number): void {
    const tod = minute % MINUTES_PER_DAY
    const awake = this.awake(tod)
    if (minute >= this.napUntil && awake && !this.wasAwake && tod === this.firstSession) this.wakeUp()
    this.minuteNow = minute
    if (awake && minute >= this.napUntil && this.millReady !== undefined && minute >= this.millReady) {
      this.money += MONJOLO.price
      this.earned += MONJOLO.price
      this.processingBonus += MONJOLO.price - this.millValue
      this.millReady = undefined
    }
    this.wasAwake = awake
    super.tick(minute, wetHours)
  }

  override build(): void {
    super.build()
    this.shop()
  }

  // --- the day ---
  wakeUp(): void {
    let income = 0
    this.herd.forEach((n, i) => (income += n * cat.animalNetPerDay(cat.ANIMALS[i]!)))
    for (const [tree, ready] of this.trees) {
      if (this.day < ready) continue
      income += tree.price * tree.units
      const inSeason = inFruitSeason(tree, Date.UTC(2027, 0, 1, 15) + this.day * DAY_MS)
      this.trees.set(tree, this.day + tree.interval * (inSeason ? 1 : FRUIT_OFF_MULTIPLIER))
    }
    income -= this.upkeep
    const whole = Math.trunc(income)
    this.money += whole
    this.earned += whole
    this.sideIncome += whole
    if (this.day && this.day % cat.OFFSPRING_EVERY_DAYS === 0) {
      this.herd = this.herd.map((n, i) => (n ? Math.min(this.shelterCap[i]!, n + 1) : 0))
    }
  }

  override endOfDay(): SpendSnapshot {
    const snap = super.endOfDay()
    const earnedToday = this.earned - this.dailyEarned.reduce((s, x) => s + x, 0)
    this.dailyEarned.push(earnedToday)
    const recent = this.dailyEarned.slice(-INCOME_WINDOW)
    const income = Math.max(1, recent.reduce((s, x) => s + x, 0) / recent.length)
    if (this.donate && this.money > DONATE_KEEP_DAYS * income) {
      const gift = Math.trunc(this.money - DONATE_KEEP_DAYS * income)
      this.money -= gift
      this.donated += gift
    }
    const full: SpendSnapshot = {
      ...snap,
      side: this.sideIncome,
      processing: Math.trunc(this.processingBonus),
      spentBy: { ...this.spentBy },
      money: Math.trunc(this.money),
      income,
      spent: this.spent,
      donated: this.donated,
      tier: this.donationTier(),
      herd: this.herd.reduce((s, x) => s + x, 0),
      trees: this.trees.size,
      bed: this.bed,
      tools: Object.values(this.toolTier).reduce((s, x) => s + x, 0),
      lastBuy: this.purchaseDays[this.purchaseDays.length - 1] ?? 0,
      buysToday: this.purchaseDays.filter((d) => d === this.day).length,
    }
    this.day += 1
    this.processedToday = new Map()
    return full
  }

  donationTier(): number {
    let tier = 0
    let total = 0
    while (total + cat.donationTierCost(tier) <= this.donated) {
      total += cat.donationTierCost(tier)
      tier += 1
    }
    return tier
  }

  // --- shopping ---
  hasWorkshop(name: string): boolean {
    return this.workshops.has(name) || this.repairsDone.includes(name)
  }

  pendingRepairCoins(): number {
    const next = REPAIR_STEPS.find((step) => !this.repairsDone.includes(step.key))
    if (!next) return 0
    return this.level >= next.level ? next.coins : 0
  }

  budget(): number {
    return this.money - RESERVE_DAYS * cat.day(this.level) - this.pendingRepairCoins()
  }

  pay(coins: number, wood = 0, stone = 0, kind = 'outro'): boolean {
    if (coins > this.budget() || this.wood < wood || this.stone < stone) return false
    this.money -= coins
    this.wood -= wood
    this.stone -= stone
    this.spent += coins
    this.spentBy[kind] = (this.spentBy[kind] ?? 0) + coins
    this.purchaseDays.push(this.day)
    return true
  }

  shop(): void {
    for (const goal of GOALS) {
      if (this.owned.has(goal.name) || goal.level > this.level) continue
      const effect = goal.effect
      if (effect.kind === 'shelter' && this.shelterCap[effect.animal]! >= effect.capacity) continue
      if (effect.kind === 'tool' && this.toolTier[effect.tool] !== effect.tier - 1) continue
      if (this.pay(goal.coins, goal.wood, goal.stone, goal.kind)) {
        this.owned.add(goal.name)
        this.apply(effect)
      }
    }
    cat.ANIMALS.forEach((a, i) => {
      while (this.herd[i]! < this.shelterCap[i]! && this.pay(cat.price(a[4], a[1]), 0, 0, 'animal')) {
        this.herd[i]! += 1
      }
    })
    // This shopper buys one of each. fruit-sim.ts models specialization and denser planting on actual maps.
    for (const t of cat.TREES) {
      if (t.level <= this.level && !this.trees.has(t) && this.pay(t.fair, 0, 0, 'árvore'))
        this.trees.set(t, this.day + t.first)
    }
    for (const [shop, slots] of [...this.slots.entries()]) {
      const level = WORKSHOP_LEVEL.get(shop)!
      if (slots < cat.WORKSHOP_MAX_SLOTS && this.pay(cat.slotPrice(level, slots - 1), 0, 0, 'vaga de oficina')) {
        this.slots.set(shop, slots + 1)
      }
    }
  }

  apply(effect: cat.GoalEffect): void {
    if (effect.kind === 'tool') this.toolTier[effect.tool] = effect.tier
    else if (effect.kind === 'bed') this.bed = Math.max(this.bed, effect.multiplier)
    else if (effect.kind === 'shelter') this.shelterCap[effect.animal] = effect.capacity
    else if (effect.kind === 'workshop') this.workshops.add(effect.name)
    else if (effect.kind === 'utility') this.upkeep += effect.upkeep
    for (const shop of FOOD_SHOPS) {
      if (shop !== 'monjolo' && this.hasWorkshop(shop) && !this.slots.has(shop)) this.slots.set(shop, 1)
    }
  }
}

/** Same player, but never donates: shows how much money the finite sinks leave in the pocket. */
export class Saver extends Spender {
  override donate = false
}

function both(days: number, biome: Biome, cls: typeof Spender): [SpendSnapshot[], SpendSnapshot[]] {
  return [run(ALL_DAY, days, biome, true, 1, cls), run(CASUAL, days, biome, true, 1, cls)]
}

/** Longest stretch of days (until `until`) without a new purchase. */
export function longestGap(daysOut: readonly Pick<SpendSnapshot, 'buysToday'>[], until: number): number {
  // Count only days without purchases, including an unfinished stretch at the end.
  let gap = 0
  let longest = 0
  for (let d = 0; d < until; d++) {
    gap = daysOut[d]!.buysToday ? 0 : gap + 1
    longest = Math.max(longest, gap)
  }
  return longest
}

export function report(days: number, biome: Biome): string[] {
  const [a, c] = both(days, biome, Saver)
  const lines = [
    `\n## bioma ${biome}: sem doações (só os gastos com fim)`,
    '| Dia | Nível (todo dia / casual) | Ganho no dia | Gasto em itens (total) | No bolso | Bolso em dias de ganho |' +
      ' Animais | Árvores | Ferramentas (tiers) | Cama |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const d of REPORT_DAYS) {
    if (d > days) continue
    const x = a[d - 1]!
    const y = c[d - 1]!
    lines.push(
      `| ${d} | ${x.level} / ${y.level} | ${grouped(x.income)} / ${grouped(y.income)} | ` +
        `${grouped(x.spent)} / ${grouped(y.spent)} | ${grouped(x.money)} / ${grouped(y.money)} | ` +
        `${fixed(x.money / x.income, 1)} / ${fixed(y.money / y.income, 1)} | ${x.herd} / ${y.herd} | ` +
        `${x.trees} / ${y.trees} | ${x.tools} / ${y.tools} | ${floatText(x.bed)}× / ${floatText(y.bed)}× |`,
    )
  }
  const until = Math.min(days, GAP_UNTIL_DAY)
  lines.push(`casual: maior intervalo sem compra nova até o dia ${until}: ${longestGap(c, until)} dias`)
  const [a2, c2] = both(days, biome, Spender)
  lines.push(
    `\n## bioma ${biome}: com doações (guarda ${DONATE_KEEP_DAYS} dias de ganho, doa o resto)`,
    '| Dia | Doado (todo dia / casual) | Faixa do Livro de Ouro |',
    '|---|---|---|',
  )
  for (const d of DONATION_REPORT_DAYS) {
    if (d > days) continue
    const x = a2[d - 1]!
    const y = c2[d - 1]!
    lines.push(`| ${d} | ${grouped(x.donated)} / ${grouped(y.donated)} | ${x.tier} / ${y.tier} |`)
  }
  lines.push(`nível dia 30 com doações: ${a2[until - 1]!.level} / ${c2[until - 1]!.level}`)
  return lines
}

export function check(): string[] {
  const [a, c] = both(CHECK_DAYS, 'mata', Saver)
  const failures = checkLevelRatio(a, c)
  for (const d of POCKET_DAYS) {
    for (const [who, r] of [
      ['non-stop', a],
      ['casual', c],
    ] as const) {
      const pocket = r[d - 1]!.money / r[d - 1]!.income
      if (pocket > POCKET_LIMIT[d])
        failures.push(`day ${d}: ${who} keeps ${fixed(pocket, 1)} days of income (limit ${POCKET_LIMIT[d]})`)
    }
  }
  const gap = longestGap(c, GAP_UNTIL_DAY)
  if (gap > MAX_DAYS_WITHOUT_PURCHASE)
    failures.push(`casual goes ${gap} days without anything new to buy (target <= ${MAX_DAYS_WITHOUT_PURCHASE})`)
  failures.push(...checkCasualLastCrop(c))
  return failures
}

if (isMain(import.meta.url)) {
  const args = scriptArgs()
  if (args.includes('--check')) reportCheck(check())
  else
    console.log(report(args[0] !== undefined ? Number(args[0]) : DEFAULT_DAYS, (args[1] ?? 'mata') as Biome).join('\n'))
}
