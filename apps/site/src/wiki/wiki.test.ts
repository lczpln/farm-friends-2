import { duration } from './format'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  REPAIRS,
  REPAIRS_SOON,
  REPAIR_IDS,
  FISHING_SHOP,
  SPOTS,
  FORGE_TOOLS,
  AREA_TOOLS,
  WORK_AREA_SHAPES,
  HOUR_MS,
  MINE_OPEN_LEVEL,
  COW_NIVEL,
  THEFT,
  CROPS,
  DECORATION,
  FISH,
  FORGE_UPGRADES,
  GOAT_NIVEL,
  GARDEN_STEPS,
  levelSpan,
  maxEnergyForLevel,
  totalXpToReach,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { carpentryPieces } from './model/decorations'
import { repairRows } from './model/repairs'
import { CARPENTRY, AREA_SHAPE, AREA_TOOL_LABEL, UNLOCK, toolWithTier } from './texts'
import { FIRST_LEVEL, LAST_LEVEL, XP_LAST_LEVEL } from './constants'
import { baitRows, fishRows, rodRows } from './model/fishing'
import { cropCards, sortCrops } from './model/crops'
import { levelRows } from './model/levels'
import { timeline, unlocksAt } from './model/timeline'
import { matchesWords, normalize, words } from './search'

const WIKI_DIR = import.meta.dirname

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return path.endsWith('.ts') && !path.endsWith('.test.ts') && name !== 'constants.ts' ? [path] : []
  })
}

/** The code without comments and string contents, so only real numeric literals are left. */
function codeOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/`(?:\\.|\$\{[^}]*\}|[^`\\])*`/g, (template) =>
      [...template.matchAll(/\$\{([^}]*)\}/g)].map((m) => m[1]).join(' '),
    )
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
}

describe('the wiki never types a game number', () => {
  it('has no numeric literal beyond 0 and 1 outside constants.ts and the tests', () => {
    const found: string[] = []
    for (const file of sourceFiles(WIKI_DIR)) {
      const code = codeOnly(readFileSync(file, 'utf8'))
      for (const match of code.matchAll(/(?<![\w.$#])(\d+(?:\.\d+)?)(?![\w])/g)) {
        if (match[1] !== '0' && match[1] !== '1') found.push(`${file.replace(WIKI_DIR, '')}: ${match[1]}`)
      }
    }
    expect(found).toEqual([])
  })
})

it('keeps game figures out of the wiki copy, including quoted labels', () => {
  const text = readFileSync(join(WIKI_DIR, 'texts.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const literals = [...text.matchAll(/'([^'\n]*)'|`([^`]*)`/g)].map((match) =>
    (match[1] ?? match[2] ?? '').replace(/\$\{[^}]+\}/g, ''),
  )
  expect(literals.filter((value) => /\b\d+/.test(value))).toEqual([])
})

describe('crop cards', () => {
  const cards = cropCards()
  it('match the ladder: count, order and every field', () => {
    expect(cards.map((card) => card.id)).toEqual(CROPS.map((crop) => crop.id))
    for (const [index, crop] of CROPS.entries()) {
      expect(cards[index]).toEqual({
        id: crop.id,
        seedId: crop.seedId,
        climate: crop.climate,
        profit: crop.sellPrice * crop.units - crop.seedPrice,
        profitPerHour: (crop.sellPrice * crop.units - crop.seedPrice) / (crop.growMs / HOUR_MS),
        name: crop.name,
        level: crop.unlockLevel,
        growMs: crop.growMs,
        seedPrice: crop.seedPrice,
        sellPrice: crop.sellPrice,
        units: crop.units,
        xp: crop.xp,
        water: crop.water,
        harvestValue: crop.sellPrice * crop.units,
      })
    }
  })
  it('sort by level, profit per hour and profit per harvest', () => {
    const perHour = sortCrops(cards, 'hour').map((card) => card.profitPerHour)
    expect(perHour).toEqual([...perHour].sort((a, b) => b - a))
    const perHarvest = sortCrops(cards, 'harvest').map((card) => card.profit)
    expect(perHarvest).toEqual([...perHarvest].sort((a, b) => b - a))
    expect(sortCrops(cards, 'level').map((card) => card.id)).toEqual(cards.map((card) => card.id))
  })
})

describe('XP table', () => {
  it('lists every level through 100 in the continuous XP table', () => {
    const rows = levelRows(FIRST_LEVEL, XP_LAST_LEVEL)
    expect(rows.map((row) => row.level)).toEqual(Array.from({ length: 100 }, (_, index) => index + 1))
    expect(rows.at(-1)).toMatchObject({
      span: levelSpan(100),
      total: totalXpToReach(100),
      maxEnergy: maxEnergyForLevel(100),
    })
  })

  it('matches levelSpan, totalXpToReach and the energy bar for every Nível', () => {
    const rows = levelRows()
    expect(rows).toHaveLength(LAST_LEVEL)
    for (const row of rows) {
      expect(row.span).toBe(levelSpan(row.level))
      expect(row.total).toBe(totalXpToReach(row.level))
      expect(row.maxEnergy).toBe(maxEnergyForLevel(row.level))
    }
  })
})

describe('timeline', () => {
  it('lists exactly what the modules open at each Nível', () => {
    const expected = new Map<number, string[]>()
    const add = (level: number, label: string) => expected.set(level, [...(expected.get(level) ?? []), label])
    for (const crop of CROPS) add(crop.unlockLevel, UNLOCK.seed(crop.name))
    for (const step of GARDEN_STEPS) add(step.level, UNLOCK.garden(step.cols, step.rows, step.plots))
    for (const tool of FORGE_TOOLS) {
      FORGE_UPGRADES[tool].forEach((step, index) => add(step.level, toolWithTier(tool, index + 1)))
    }
    for (const tool of AREA_TOOLS) {
      FORGE_UPGRADES[tool].forEach((step, index) =>
        add(step.level, UNLOCK.area(AREA_SHAPE[WORK_AREA_SHAPES[index + 1]!], AREA_TOOL_LABEL[tool])),
      )
    }
    for (const offer of FISHING_SHOP) add(offer.nivel, offer.name)
    for (const spot of SPOTS) add(spot.level, UNLOCK.spot(spot.name))
    add(MINE_OPEN_LEVEL, UNLOCK.mine)
    add(THEFT.minLevel, UNLOCK.theft)
    add(COW_NIVEL, UNLOCK.cow)
    add(GOAT_NIVEL, UNLOCK.goat)
    for (const piece of DECORATION)
      if (!piece.fairOnly) add(piece.nivel, CARPENTRY.decoration(piece.name, !!piece.season))
    for (const row of repairRows()) add(row.nivel, CARPENTRY.chip(row.name))
    for (let level = FIRST_LEVEL; level <= LAST_LEVEL; level++) {
      const max = maxEnergyForLevel(level)
      const extra = max - maxEnergyForLevel(level - 1)
      if (extra > 0) add(level, UNLOCK.energy(extra, max))
      expect(
        unlocksAt(level)
          .map((item) => item.label)
          .sort(),
        `Nível ${level}`,
      ).toEqual((expected.get(level) ?? []).sort())
    }
  })
  it('lists every carpenter decoration, including seasonal pieces, in catalogue order', () => {
    expect(carpentryPieces).toEqual(DECORATION.filter((piece) => !piece.fairOnly))
  })
  it('has no empty row and keeps Níveis in order', () => {
    const rows = timeline()
    expect(rows.every((row) => row.unlocks.length > 0)).toBe(true)
    expect(rows.map((row) => row.level)).toEqual([...rows.map((row) => row.level)].sort((a, b) => a - b))
  })
})

it('shows every available repair stage and its live costs in level order', () => {
  const rows = repairRows()
  for (const id of REPAIR_IDS) {
    const expected = REPAIRS_SOON.has(id) ? [] : REPAIRS[id]
    expect(rows.filter((row) => row.id === id)).toMatchObject(expected)
  }
  expect(rows.map((row) => row.nivel)).toEqual(rows.map((row) => row.nivel).sort((a, b) => a - b))
})

describe('fishing and animals', () => {
  it('publishes the price, icon and level of every item in Ana’s shop', () => {
    const rods = rodRows()
    const baits = baitRows()
    for (const offer of FISHING_SHOP) {
      if (offer.kind === 'rod') expect(rods).toContainEqual(offer)
      else
        expect(baits).toContainEqual(
          expect.objectContaining({ icon: offer.itemId, name: offer.name, price: offer.price, level: offer.nivel }),
        )
    }
    expect(rods.some((rod) => rod.itemId === 'ferramenta-vara-ouro')).toBe(false)
    expect(baits.find((bait) => bait.icon === 'isca-fruta')?.level).toBeUndefined()
  })
  it('lists every fish of the catalogue with its price', () => {
    const rows = fishRows()
    expect(rows.map((row) => row.id)).toEqual(FISH.map((fish) => fish.id))
    for (const row of rows) expect(row.price).toBe(FISH.find((fish) => fish.id === row.id)?.price)
  })
  it('puts the cow and the goat on the timeline', () => {
    expect(unlocksAt(COW_NIVEL).some((unlock) => unlock.icon === 'leite')).toBe(true)
    expect(unlocksAt(GOAT_NIVEL).some((unlock) => unlock.icon === 'leite-de-cabra')).toBe(true)
  })
})

describe('search', () => {
  it('ignores accents and case', () => {
    expect(matchesWords(normalize('Peixe Traíra'), words('traira'))).toBe(true)
    expect(matchesWords(normalize('Nível 22'), words('nivel 22'))).toBe(true)
    expect(matchesWords(normalize('Nível 22'), words('nivel 23'))).toBe(false)
    expect(matchesWords(normalize('Nível 22'), words('nivel 2'))).toBe(false)
    expect(matchesWords(normalize('Nível 38 · 22.000 réis'), words('nivel 22'))).toBe(false)
  })
  it('needs every word', () => {
    expect(matchesWords('semente de milho', words('milho trigo'))).toBe(false)
    expect(words('   ')).toEqual([])
  })
})

it('keeps the readable duration text for both hour and multi-day clocks', () => {
  expect(duration(2 * HOUR_MS)).toBe('2 h')
  expect(duration(48 * HOUR_MS)).toBe('2 dias')
})
