import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  COW_NIVEL,
  CROPS,
  FISH,
  FORGE_UPGRADES,
  GOAT_NIVEL,
  GARDEN_STEPS,
  levelSpan,
  maxEnergyForLevel,
  totalXpToReach,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { LAST_LEVEL } from './constants'
import { fishRows } from './model/fishing'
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

describe('crop cards', () => {
  const cards = cropCards()
  it('match the ladder: count, order and every field', () => {
    expect(cards.map((card) => card.id)).toEqual(CROPS.map((crop) => crop.id))
    for (const [index, crop] of CROPS.entries()) {
      expect(cards[index]).toMatchObject({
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
    for (const crop of CROPS) {
      expect(unlocksAt(crop.unlockLevel).some((unlock) => unlock.icon === crop.seedId)).toBe(true)
    }
    for (const step of GARDEN_STEPS) {
      expect(unlocksAt(step.level).some((unlock) => unlock.icon === 'cerca')).toBe(true)
    }
    for (const steps of Object.values(FORGE_UPGRADES)) {
      for (const step of steps) expect(unlocksAt(step.level).length).toBeGreaterThan(0)
    }
  })
  it('has no empty row and keeps Níveis in order', () => {
    const rows = timeline()
    expect(rows.every((row) => row.unlocks.length > 0)).toBe(true)
    expect(rows.map((row) => row.level)).toEqual([...rows.map((row) => row.level)].sort((a, b) => a - b))
  })
})

describe('fishing and animals', () => {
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
  })
  it('needs every word', () => {
    expect(matchesWords('semente de milho', words('milho trigo'))).toBe(false)
    expect(words('   ')).toEqual([])
  })
})
