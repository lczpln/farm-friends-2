import { spanWords } from './calendarWords'
import { duration } from './format'
import { orchardRows } from './model/orchard'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  SEASON_SLOWEST,
  growthOfHour,
  grownMsAt,
  rollRipeQuality,
  settleGrowth,
  type FarmContext,
  type FarmTile,
  type PlayerDoc,
  BUILD_HOURS,
  BUILD_ID,
  BUILD_NAME,
  PLACED_BUILDS,
  REPAIRS,
  REPAIRS_SOON,
  REPAIR_IDS,
  FISHING_SHOP,
  FORGE_TOOLS,
  AREA_TOOLS,
  WORK_AREA_SHAPES,
  HOUR_MS,
  priceAtQuality,
  MINE_OPEN_LEVEL,
  COW_NIVEL,
  THEFT,
  CROPS,
  CHEST_STEPS,
  COOKING_SPOTS,
  COOKING_STEPS,
  DECORATION,
  CHAMPIONSHIP_TROPHY,
  IPE_BLOOM,
  SEASONS,
  FORGE_UPGRADES,
  FORGE_CRAFTS,
  RARE_ID,
  decorationById,
  isMadeByCedinho,
  GOAT_NIVEL,
  GARDEN_STEPS,
  HORSES,
  HORSE_WHISTLE,
  OVEN,
  STOVE,
  CROP_ROLE,
  levelSpan,
  maxEnergyForLevel,
  stallReferencePrice,
  totalXpToReach,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { carpentryPieces, fairPieces } from './model/decorations'
import { rareRows } from './model/rares'
import { repairRows } from './model/repairs'
import { CARPENTRY, AREA_SHAPE, AREA_TOOL_LABEL, TIER_NAME, UNLOCK, toolIcon, toolWithTier } from './texts'
import { FIRST_LEVEL, LAST_LEVEL, QUESTION_ANSWERS, XP_LAST_LEVEL } from './constants'
import { OPEN_FISH, OPEN_SPOTS, baitRows, fishRows, rodRows } from './model/fishing'
import { farmRows } from './model/farms'
import { materialRows } from './model/wilds'
import { animalProducts } from './model/animals'
import { cropCards, sortCrops } from './model/crops'
import { bestSeeds, inClimate, usualProfit } from './model/seedPicker'
import { pricesByStars } from './model/stars'
import { levelRows } from './model/levels'
import { timeline, unlocksAt } from './model/timeline'
import { itemId, placesOf } from './itemLinks'
import { versionedArt } from '../versionedArt'
import { askedWords, buildIndex, searchIndex, type SearchIndex } from './searchIndex'
import { SYNONYMS } from './searchWords'
import { buildRows, machineRows } from './model/buildings'
import { MONTHS } from './guideTexts'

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

it.each(['texts.ts', 'guideTexts.ts'])('keeps game figures out of the wiki copy in %s, quoted labels too', (file) => {
  const text = readFileSync(join(WIKI_DIR, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const literals = [...text.matchAll(/'([^'\n]*)'|`([^`]*)`/g)].map((match) =>
    (match[1] ?? match[2] ?? '').replace(/\$\{[^}]+\}/g, ''),
  )
  expect(literals.filter((value) => /\b\d+/.test(value))).toEqual([])
})

it('lists the second garden with the same price, materials and hours as the farm', () => {
  const id = BUILD_ID.secondGarden
  const { nivel, reis, materials } = PLACED_BUILDS[id]
  expect(buildRows().find((row) => row.id === id)).toMatchObject({
    nivel,
    reis,
    icon: 'cerca',
    materials: Object.entries(materials).map(([icon, qty]) => ({ icon, qty })),
    workMs: BUILD_HOURS[id] * HOUR_MS,
  })
})

describe('seed calculator', () => {
  const cards = cropCards()
  const quarterMs = HOUR_MS / 4
  const levels = Array.from({ length: LAST_LEVEL }, (_, place) => place + 1)

  it('gives an open seed that is ripe in time and that no other such seed beats at the goal', () => {
    for (const level of levels) {
      for (const backInMs of [undefined, quarterMs, HOUR_MS]) {
        const fits = cards.filter((card) => card.level <= level && card.growMs <= (backInMs ?? Infinity))
        const top = (of: (card: (typeof cards)[number]) => number): number => Math.max(...fits.map(of))
        const [richest] = bestSeeds(cards, { level, goal: 'reis', backInMs })
        const [wisest] = bestSeeds(cards, { level, goal: 'xp', backInMs })
        expect(fits).toContain(richest)
        expect(fits).toContain(wisest)
        const usual = (card: (typeof cards)[number]): number => usualProfit(card, level)
        expect([usual(richest!), wisest!.xp]).toEqual([top(usual), top((card) => card.xp)])
      }
    }
  })

  it('keeps to the balanced kind for a bit of each, and has nothing when no seed is ripe in time', () => {
    for (const level of levels)
      expect([CROP_ROLE.steady, CROP_ROLE.fast]).toContain(bestSeeds(cards, { level, goal: 'balance' })[0]!.role)
    expect(bestSeeds(cards, { level: LAST_LEVEL, goal: 'reis', backInMs: 1 })).toEqual([])
  })

  it('tells the time and the usual profit that the game itself gives (Lucas 2027-01-02)', () => {
    const plantedAt = 0
    const level = LAST_LEVEL
    const harvests = 1000
    for (const degrees of [3, 15, 24, 35]) {
      const growth = growthOfHour({ meanC: degrees, wet: false })
      for (const [index, card] of inClimate(cards, degrees).entries()) {
        const sheet = CROPS[index]!
        const now = Math.ceil(card.growMs)
        const tile: FarmTile = {
          tilled: true,
          wetUntil: Infinity,
          crop: { cropId: card.id, plantedAt, grownMs: 0, checkedAt: plantedAt },
        }
        expect(grownMsAt(tile.crop!, tile, sheet, now - 1000, growth)).toBeLessThan(sheet.growMs)
        settleGrowth(tile, sheet, now, growth)
        expect(tile.crop!.grownMs).toBe(sheet.growMs)
        const doc = { progress: { level } } as PlayerDoc
        let earned = 0
        for (let harvest = 0; harvest < harvests; harvest++) {
          const ctx = { doc, now, growth, random: () => (harvest + 0.5) / harvests } as FarmContext
          earned += priceAtQuality(sheet.sellPrice, rollRipeQuality(ctx, tile, sheet)) * sheet.units
        }
        const usual = usualProfit(card, level)
        expect(Math.abs(earned / harvests - sheet.seedPrice - usual) / usual).toBeLessThan(0.01)
      }
    }
  })

  it('counts on more stars the further the player is above the seed (Lucas 2027-01-02)', () => {
    const yam = cards.find((card) => card.id === 'inhame')!
    expect(usualProfit(yam, yam.level)).toBeGreaterThan(yam.profits[0]!)
    expect(usualProfit(yam, yam.level + 5)).toBeGreaterThan(usualProfit(yam, yam.level))
    // In the cold the older tomato, with its three stars, beats the newer pea held to two.
    const inTheCold = inClimate(cards, 10)
    const [best] = bestSeeds(inTheCold, { level: 22, goal: 'reis' })
    expect(best!.level).toBeLessThan(22)
  })

  it('counts the temperature: far from its range a seed takes longer, loses its third star and may not be ripe in time', () => {
    const garlicAt = (degrees: number) => inClimate(cards, degrees).find((card) => card.id === 'alho')!
    const ideal = cards.find((card) => card.id === 'alho')!
    const hot = garlicAt(ideal.climate.maxC + 4)
    expect(hot).toMatchObject({ growMs: ideal.growMs / SEASON_SLOWEST, growsSlower: true, maxStars: 2 })
    expect(hot.profits).toEqual(ideal.profits.slice(0, 3))
    expect(hot.profitsPerHour).toEqual(ideal.profitsPerHour.slice(0, 3).map((profit) => profit * SEASON_SLOWEST))
    expect(garlicAt(ideal.climate.maxC)).toMatchObject({
      growMs: ideal.growMs,
      growsSlower: false,
      maxStars: undefined,
    })
    const wish = { level: 30, goal: 'reis', backInMs: ideal.growMs } as const
    expect(bestSeeds(cards, wish)[0]!.id).toBe('alho')
    const inTheHeat = inClimate(cards, ideal.climate.maxC + 4)
    expect(bestSeeds(inTheHeat, wish)[0]!.id).not.toBe('alho')
    // With all the time in the world the lost star alone takes it off the top.
    expect(bestSeeds(inTheHeat, { level: 30, goal: 'reis' })[0]!.id).not.toBe('alho')
  })
})

describe('crop cards', () => {
  const cards = cropCards()
  it('match the ladder: count, order and every field', () => {
    expect(cards.map((card) => card.id)).toEqual(CROPS.map((crop) => crop.id))
    for (const [index, crop] of CROPS.entries()) {
      const values = [0, 1, 2, 3].map((stars) => priceAtQuality(crop.sellPrice, stars) * crop.units)
      const profits = values.map((value) => value - crop.seedPrice)
      expect(cards[index]).toEqual({
        id: crop.id,
        seedId: crop.seedId,
        climate: crop.climate,
        profits,
        profitsPerHour: profits.map((profit) => (profit * HOUR_MS) / crop.growMs),
        profitShare: expect.any(Number) as number,
        xpShare: expect.any(Number) as number,
        name: crop.name,
        role: crop.role,
        level: crop.unlockLevel,
        growMs: crop.growMs,
        seedPrice: crop.seedPrice,
        sellPrice: crop.sellPrice,
        units: crop.units,
        xp: crop.xp,
        water: crop.water,
        harvestValues: values,
      })
    }
  })
  it('fill the bar of réis only for Mais réis and the bar of XP only for Mais XP', () => {
    for (const { name, role, profitShare, xpShare } of cards) {
      expect([profitShare === 1, xpShare === 1], name).toEqual([role === CROP_ROLE.reis, role === CROP_ROLE.xp])
      expect(Math.max(profitShare, xpShare), name).toBeLessThanOrEqual(1)
    }
  })
  it('sort by level and by profit', () => {
    const perHarvest = sortCrops(cards, 'harvest').map((card) => card.profits[0]!)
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
    for (const craft of FORGE_CRAFTS) add(craft.level, UNLOCK.craft(decorationById(craft.itemId).name))
    for (const build of buildRows()) add(build.nivel, UNLOCK.build(BUILD_NAME[build.id]))
    for (const machine of machineRows()) add(machine.nivel, UNLOCK.recipe(machine.name))
    for (const dish of [...STOVE.recipes, ...OVEN.recipes]) add(dish.level, UNLOCK.dish(dish.name))
    for (const spot of OPEN_SPOTS) add(spot.level, UNLOCK.spot(spot.name))
    for (const step of CHEST_STEPS) add(step.level, UNLOCK.chest(step.slots))
    for (const spot of COOKING_SPOTS)
      for (const step of COOKING_STEPS[spot]) add(step.level, UNLOCK.cookingQueue(spot, step.places))
    for (const { tree } of orchardRows(MONTHS.length)) add(tree.level, UNLOCK.fruitTree(tree.name))
    add(MINE_OPEN_LEVEL, UNLOCK.mine)
    add(THEFT.minLevel, UNLOCK.theft)
    add(COW_NIVEL, UNLOCK.cow)
    add(GOAT_NIVEL, UNLOCK.goat)
    for (const horse of HORSES) add(horse.nivel, UNLOCK.horse(horse.name, horse.kind))
    add(HORSE_WHISTLE.nivel, HORSE_WHISTLE.name)
    for (const piece of DECORATION)
      if (isMadeByCedinho(piece)) add(piece.nivel, CARPENTRY.decoration(piece.name, !!piece.season))
    for (const row of repairRows()) add(row.nivel, UNLOCK.build(row.name))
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
  it("tells of every decoration once: at the carpenter, at the fair, how a rare one comes, or as Ana's prize", () => {
    const rares = rareRows()
    expect(rares.every(({ how }) => how)).toBe(true)
    const told = [...carpentryPieces, ...fairPieces].map((piece) => piece.id)
    expect([...told, ...rares.map(({ id }) => id), CHAMPIONSHIP_TROPHY].sort()).toEqual(
      DECORATION.map((piece) => piece.id).sort(),
    )
  })
  it('says what a rare one asks for in the numbers of the rules', () => {
    const how = Object.fromEntries(rareRows().map(({ id, how }) => [id, how]))
    expect(how[RARE_ID.figurehead]).toContain('só no Rio da estrada ou no Brejo do Sapo): cerca de um a cada 400')
    expect(how[RARE_ID.lantern]).toContain('5 ametistas, 2 barras de prata e 20.000 réis')
    expect(how[RARE_ID.horseshoe]).toContain('40 cenouras de 3 estrelas')
    expect(how[RARE_ID.nest]).toContain('Limite de um por fazenda')
  })
  it('says each season in whole months, or by its days', () => {
    expect(SEASONS.map((season) => spanWords(season))).toEqual([
      'janeiro',
      'fevereiro',
      'junho e julho',
      'setembro',
      '1º de dezembro a 6 de janeiro',
    ])
    expect(spanWords(IPE_BLOOM)).toBe('junho a agosto')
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
  it('shows Serra without a home fishing spot and keeps its fish at the public river', () => {
    expect(farmRows().find((row) => row.biome === 'serra')?.spot).toBeNull()
    expect(fishRows().find((row) => row.id === 'cascudo')?.spots).toEqual(['Rio da estrada'])
  })

  it('lists the Brejo as an additional source of clay and the source of its two local materials', () => {
    const found = materialRows().filter((row) => row.gatheredAt === 'Brejo do Sapo')
    expect(found.map((row) => row.id).sort()).toEqual(['aguape', 'argila', 'taboa'])
    expect(found.find((row) => row.id === 'argila')?.biome).toBe('rio')
    expect(found.filter((row) => row.biome === undefined)).toHaveLength(2)
  })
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
  })
  it('shows larvae as a gathered bait with the four local fish and no shop price', () => {
    const row = baitRows().find((bait) => bait.icon === 'larvas')!
    expect(row).toMatchObject({ level: REPAIRS.ponte[0]!.nivel, price: 0, gatheredAt: 'Brejo do Sapo' })
    expect(row.attracts.map((fish) => fish.key)).toEqual([
      'peixe-tuvira',
      'peixe-mucum',
      'peixe-jacunda',
      'peixe-piramboia',
    ])
    expect(FISHING_SHOP.some((o) => o.itemId === row.icon)).toBe(false)
  })
  it('lists every fish a player can reach with its price, and never the boat that is not in the game', () => {
    expect(OPEN_SPOTS.some((spot) => spot.id === 'barco')).toBe(false)
    const rows = fishRows()
    expect(rows).toHaveLength(26)
    expect(
      rows.filter((r) => r.spots.length === 1 && r.spots[0] === 'Brejo do Sapo').map((r) => [r.id, r.period, r.rain]),
    ).toEqual([
      ['tuvira', 'day', false],
      ['mucum', 'night', false],
      ['jacunda', 'day', true],
      ['piramboia', 'night', true],
    ])
    expect(rows.find((r) => r.id === 'dourado')).toMatchObject({
      period: 'both',
      spots: ['Rio do quintal', 'Rio da estrada', 'Brejo do Sapo (só à noite)'],
    })
    expect(rows.find((r) => r.id === 'piau')).toMatchObject({ rain: true, period: 'night' })
    expect(rows.find((r) => r.id === 'matrinxa')).toMatchObject({ rain: false, period: 'both' })
    expect(rows.find((r) => r.id === 'canivete')).toMatchObject({ rain: true, period: 'day' })
    expect(rows.map((row) => row.id)).toEqual(OPEN_FISH.map((fish) => fish.id))
    for (const row of rows) expect(row.price).toBe(OPEN_FISH.find((fish) => fish.id === row.id)?.price)
  })
  it('tells what Danilo pays for eggs, milk and cheese with any number of stars', () => {
    for (const { id, sellPrice } of animalProducts)
      pricesByStars(sellPrice).forEach((price, stars) => expect(price, id).toBe(stallReferencePrice(id, stars)))
  })
  it('puts the cow and the goat on the timeline', () => {
    expect(unlocksAt(COW_NIVEL).some((unlock) => unlock.icon === 'leite')).toBe(true)
    expect(unlocksAt(GOAT_NIVEL).some((unlock) => unlock.icon === 'leite-de-cabra')).toBe(true)
  })
})

describe('smart search', () => {
  const entries = [
    { title: 'Vila Vender', text: 'Ponha a colheita no caixote e venda tudo' },
    { title: 'Culturas', text: 'nivel 4 Cenoura Semente 22 réis' },
    { title: 'Níveis', text: 'Nível 22 Semente de melancia' },
    { title: 'Galinheiro', text: 'Cada galinha come uma porção de ração' },
    { title: 'Clima', text: 'Chuva rega os canteiros' },
    { title: 'Roubo', text: 'Só dá para roubar de amigos' },
  ]
  const index = buildIndex(entries)
  const best = (query: string): string | undefined => {
    const ranked = [...searchIndex(index, query).scores].sort((a, b) => b[1] - a[1])
    return ranked[0] && entries[ranked[0][0]]!.title
  }

  it.each([
    ['CENOURAS', 'Culturas'],
    ['como eu faço pra ganhar dinheiro?', 'Vila Vender'],
    ['o que as galinhas comem', 'Galinheiro'],
    ['ladrão', 'Roubo'],
    ['level 22', 'Níveis'],
  ])('answers "%s" with %s first', (query, title) => expect(best(query)).toBe(title))

  it.each([
    ['cenora', 'Culturas', 'cenoura'],
    ['xuva', 'Clima', 'chuva'],
    ['galinhiero', 'Galinheiro', 'galinheiro'],
  ])('forgives the typing mistake in "%s" and says what it looked for', (query, title, corrected) => {
    expect(best(query)).toBe(title)
    expect(searchIndex(index, query).corrected).toBe(corrected)
  })

  it('keeps a level and its number together, apart from prices', () => {
    expect([...searchIndex(index, 'nivel 22').scores.keys()]).toEqual([2])
    expect(searchIndex(index, 'nivel 2').scores.size).toBe(0)
  })

  it('needs everything that was asked, or shows the closest and says so', () => {
    expect(searchIndex(index, 'semente cenoura')).toMatchObject({ closest: false })
    expect(searchIndex(index, 'semente cenoura').scores.size).toBe(1)
    expect(searchIndex(index, 'cenoura helicoptero')).toMatchObject({ closest: true })
  })

  it('answers nothing to an empty search or to a word that is nowhere', () => {
    expect(searchIndex(index, '   ').scores.size).toBe(0)
    expect(searchIndex(index, 'helicoptero').scores.size).toBe(0)
  })

  it('does not take a word that says nothing for a form of a synonym, unless it is that very word', () => {
    const page = buildIndex(['Como começar', 'Toque em Comer', 'Quem é quem'].map((text) => ({ title: '', text })))
    expect([...searchIndex(page, 'comida').scores.keys()]).toEqual([1])
    expect([...searchIndex(page, 'npc').scores.keys()]).toEqual([2])
  })

  it('puts the row named as what was asked before the ones that only mention it', () => {
    const page = buildIndex([
      { title: 'Cozinha', text: 'Moqueca 1 tomate', name: 'Moqueca' },
      { title: 'Cozinha', text: 'Tomate seco 2 tomates', name: 'Tomate seco' },
      { title: 'Culturas', text: 'Tomate Nível 21 Venda 440 réis', name: 'Tomate' },
    ])
    const { scores } = searchIndex(page, 'quanto vale o tomate')
    expect(Math.max(...scores.values())).toBe(scores.get(2))
  })

  it('takes "3 estrelas" as one thing: the price of what was asked, never what comes in 3 units', () => {
    const columns = 'Venda com uma estrela com 2 estrelas com 3 estrelas'
    const page = buildIndex([
      { title: 'Estrelas', text: 'Colheitas de 3 estrelas são raras' },
      { title: 'Culturas', text: 'Tomate 5 unidades 440 réis', name: 'Tomate', columns },
      { title: 'Culturas', text: 'Feijão 3 unidades 7 réis', name: 'Feijão', columns },
    ])
    const found = (query: string): number[] => [...searchIndex(page, query).scores.keys()]
    expect(found('tomate 3 estrelas')).toEqual([1])
    expect(found('quanto vale o feijão com duas estrelas')).toEqual([2])
    expect(found('três estrelas')).toEqual([0])
  })

  it('finds a thing by what people call it: "casa cachorro", "casa das galinhas"', () => {
    const page = buildIndex([
      { title: 'Roubo', text: 'O cachorro late; se você não estiver em casa, nada feito' },
      { title: 'Carpintaria', text: 'Casinha do cachorro 3.500 réis', name: 'Casinha do cachorro' },
      { title: 'Construções', text: 'Galinheiro 60.000 réis', name: 'Galinheiro' },
    ])
    const first = (query: string): number | undefined =>
      [...searchIndex(page, query).scores].sort((a, b) => b[1] - a[1])[0]?.[0]
    expect(first('casa cachorro')).toBe(1)
    expect(first('casa das galinhas')).toBe(2)
  })

  it('also shows what asks for the thing, in the plural, after the thing itself', () => {
    const page = buildIndex([
      { title: 'Forja', text: 'Regador Nível 16 6 barras de prata', name: 'Regador' },
      { title: 'Barras', text: 'Barra de prata 2 minérios de prata', name: 'Barra de prata' },
    ])
    const { scores } = searchIndex(page, 'barra de prata')
    expect(scores.size).toBe(2)
    expect(scores.get(1)).toBeGreaterThan(scores.get(0)!)
  })

  it('does not show every row of a table because its column has the word', () => {
    const page = buildIndex([
      { title: '', text: 'Uma pedra dá pedra; venda no caixote' },
      { title: '', text: 'Cobre 1 a 2', columns: 'Minério Venda' },
      { title: '', text: 'Pedra 5 réis', columns: 'Minério Venda' },
    ])
    expect([...searchIndex(page, 'venda pedra').scores.keys()].sort()).toEqual([0, 2])
  })

  it('takes "prata" and "prato" for two things, and "quanto tempo" for no question about the weather', () => {
    const page = buildIndex(
      ['Barra de prata', 'Prato de peixe', 'O tempo no topo da tela'].map((text) => ({ title: '', text })),
    )
    expect([...searchIndex(page, 'prata').scores.keys()]).toEqual([0])
    expect(askedWords('quanto tempo demora a cenoura')).toEqual(['cenoura'])
    expect(askedWords('árvores frutíferas')).toEqual(['frutifera'])
    expect(askedWords('horta 2')).toEqual(['segunda', 'horta'])
    expect(askedWords('como está o tempo')).toContain('tempo')
  })

  /** The entry a question finds first, by its place in the page. */
  const firstOf = (page: SearchIndex, query: string): number | undefined =>
    [...searchIndex(page, query).scores].sort((a, b) => b[1] - a[1])[0]?.[0]

  it.each([
    ['onde fica a feira?', 0],
    ['que horas abre a feira', 1],
    ['qnto custa a muda na feira', 2],
    ['como compro na feira', 3],
    ['pq a feira ta vazia', 4],
  ])('tells what kind of answer "%s" wants, among lines about the same thing', (query, answer) => {
    const page = buildIndex(
      [
        'A feira fica ao lado da capela',
        'A feira abre das 5h às 19h',
        'Muda na feira 300 réis',
        'Toque na feira e escolha Comprar',
        'A feira só funciona se for dia de feira',
      ].map((text) => ({ title: 'Vila', text, isSentence: true })),
    )
    expect(firstOf(page, query)).toBe(answer)
  })

  it('finds an answer that shares no word with the question by the questions it is known to answer', () => {
    const page = buildIndex([
      { title: '', text: 'A planta cresce em qualquer estação' },
      { title: '', text: 'Sem água ela só espera', asks: ['minha planta morreu', 'quantas vezes rego'] },
    ])
    expect(firstOf(page, 'por que minhas plantas morreram?')).toBe(1)
    expect(firstOf(page, 'planta')).toBe(0)
  })

  it('answers a question with the best lines only, and a name or a "quais" with all of them', () => {
    const page = buildIndex(CROPS.map(({ id }) => ({ title: 'Culturas', text: `Semente ${id}` })))
    const question = searchIndex(page, 'onde compro semente')
    expect(question).toMatchObject({ isCut: true })
    expect(question.scores.size).toBe(QUESTION_ANSWERS)
    expect(searchIndex(page, 'semente')).toMatchObject({ isCut: false })
    expect(searchIndex(page, 'semente').scores.size).toBe(CROPS.length)
    expect(searchIndex(page, 'quais sementes existem').scores.size).toBe(CROPS.length)
  })

  it('never takes a word for another that starts with a different sound', () => {
    const page = buildIndex([{ title: '', text: 'O telhado tem uma telha solta' }])
    expect(searchIndex(page, 'velha').scores.size).toBe(0)
    expect(searchIndex(page, 'telia').corrected).toBe('telha')
  })

  it('writes the synonyms the way words are compared', () => {
    for (const word of [...Object.keys(SYNONYMS), ...Object.values(SYNONYMS).flat()]) {
      expect(word).toMatch(/^[a-z]+$/)
    }
  })
})

it('keeps the readable duration text for both hour and multi-day clocks', () => {
  expect(duration(2 * HOUR_MS)).toBe('2 h')
  expect(duration(48 * HOUR_MS)).toBe('2 dias')
})

it('says how long every fruit tree takes after the first harvest, and joins a season over the new year', () => {
  const rows = orchardRows(MONTHS.length)
  const grape = rows.find(({ tree }) => tree.fruit === 'fruta-uva')!
  expect([duration(grape.nextMs), duration(grape.nextOffSeasonMs)]).toEqual(['1 dia', '3 dias'])
  expect(grape.season).toEqual([
    { from: 12, to: 2 },
    { from: 7, to: 8 },
  ])
  // Each row's runs cover its months and no other.
  for (const { tree, season } of rows) {
    const covered = season.flatMap(({ from, to }) => {
      const length = ((to - from + MONTHS.length) % MONTHS.length) + 1
      return Array.from({ length }, (_, i) => ((from - 1 + i) % MONTHS.length) + 1)
    })
    expect(covered).toEqual([...tree.months])
  }
})

it('finds the picture of every tool at every tier, copper included (its icon id is still bronze)', () => {
  const sheet = readFileSync(join(WIKI_DIR, '../../public/arte/icones.json'), 'utf8')
  const icons = new Set((JSON.parse(sheet) as { icons: { id: string }[] }).icons.map((icon) => icon.id))
  for (const tool of FORGE_TOOLS) TIER_NAME.forEach((_, tier) => expect(icons).toContain(toolIcon(tool, tier)))
})

describe('links to the things the wiki names', () => {
  it('looks for the thing itself before what tells about it under another name', () => {
    expect(placesOf('barra-cobre-prata')[0]).toBe(itemId('barra-cobre-prata'))
    expect(placesOf('semente-milho')).toContain(itemId('milho'))
    expect(placesOf('leite-vaca')[0]).toBe(itemId('leite-vaca'))
    expect(placesOf('desbloqueio-mina')[0]).toBe('mina')
  })

  it('sends every forged tier to its tool', () => {
    for (const tool of FORGE_TOOLS)
      FORGE_UPGRADES[tool].forEach((_, step) =>
        expect(placesOf(toolIcon(tool, step + 1))).toContain(itemId(toolIcon(tool, 0))),
      )
  })

  it('grinds the flour where it says', () => {
    const jobs = repairRows().map((row) => itemId(row.key))
    expect(placesOf('fuba').some((place) => jobs.includes(place))).toBe(true)
  })
})

describe('versions of the exported pictures', () => {
  it('gives the picture and its table the hash of what they hold, and leaves an unknown address alone', () => {
    const versions = { '/arte/icones.png': 'a1', '/arte/icones.json': 'b2' }
    expect(versionedArt('/arte/icones.png', versions)).toBe('/arte/icones.png?v=a1')
    expect(versionedArt('/arte/icones.json', versions)).toBe('/arte/icones.json?v=b2')
    expect(versionedArt('/arte/outra.png', versions)).toBe('/arte/outra.png')
  })
})
