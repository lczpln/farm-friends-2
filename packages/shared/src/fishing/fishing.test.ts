import { describe, expect, it } from 'vitest'
import { defaultStarterLook, type Biome } from '../account'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { equipFishingGear } from './gear'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { itemInfo, isSellableItem } from '../items/catalogue'
import { FARM_REFUSAL, type FarmContext } from '../farming/plots'
import { createPlayerDoc } from '../player/createPlayerDoc'
import {
  CAST_ENERGY,
  CATCH_BONUS_BY_DIFFICULTY,
  FIRST_CATCH_ENERGY,
  FISH,
  fishOf,
  PUBLIC_SPOT,
  SPOTS,
} from './catalogue'
import { bitePool } from './bitePool'
import { sideWorkXp } from '../progress/sideWork'
import { totalXpToReach } from '../progress/level'
import { cloneDoc, type PlayerDoc } from '../player/PlayerDoc'
import {
  BITE_WAIT_MS,
  BITE_WINDOW_MS,
  catchXp,
  fishQuality,
  CAST_FLIGHT_MS,
  castLine,
  needsFishingLesson,
  RAIN_BITE_WAIT_SHARE,
  ESCAPE,
  LINE_LASTS_MS,
  reelIn,
  rodOfDoc,
  REEL_EARLY_SLACK_MS,
  spotLockedUntil,
  type CatchResult,
} from './fishing'
import { perfectTaps, replayFight } from './rhythm'
import type { CastLine } from '../player/PlayerDoc'

/** Noon in Brasília (15:00 UTC): day fish. */
const T0 = Date.UTC(2026, 11, 6, 15)
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function farm(biome: Biome = 'rio', rolls: number[] = [0.5, 0, 0.25, 0.5]): FarmContext {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'Sítio', biome, world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  let next = 0
  return { doc, ground: new Ground(tileset, 4, 4), now: T0, random: () => rolls[next++] ?? 0.5 }
}

function cast(ctx: FarmContext): CastLine {
  const line = castLine(ctx)
  if (typeof line === 'string') throw new Error(line)
  return line
}

/** All the farm XP a doc holds, across levels. */
function farmXp(doc: PlayerDoc): number {
  return totalXpToReach(doc.progress.level) + doc.progress.xp
}

/** Reels in after the whole fight, hooking `hookMs` after the bite. */
function reelPerfect(ctx: FarmContext, line: CastLine, hookMs = 200): CatchResult {
  const fish = fishOf(line.fishId)!
  const taps = perfectTaps(fish, line.seed, rodOfDoc(ctx.doc))
  const { endMs } = replayFight(fish, line.seed, taps, rodOfDoc(ctx.doc))
  const result = reelIn({ ...ctx, now: line.biteAt + hookMs + endMs }, { hookMs, taps })
  if (typeof result === 'string') throw new Error(result)
  return result
}

describe('Ana’s first cast lesson', () => {
  it.each([true, false])('stays learnt after rejoining, landed = %s', (landed) => {
    const ctx = farm()
    expect(needsFishingLesson(ctx.doc)).toBe(true)
    const line = cast(ctx)
    if (landed) expect(reelPerfect(ctx, line).landed).toBe(true)
    else expect(reelIn({ ...ctx, now: line.biteAt - 100 }, { hookMs: -100, taps: [] })).toMatchObject({ landed: false })
    expect(needsFishingLesson(cloneDoc(ctx.doc))).toBe(false)
    const seen = [...ctx.doc.story.seen]
    cast(ctx)
    expect(ctx.doc.story.seen).toEqual(seen)
    expect(needsFishingLesson(farm().doc)).toBe(true)
  })

  it('ignores refusal, counts a visit and recognises older albums', () => {
    const ctx = farm('campo')
    expect(castLine(ctx)).toBe(FARM_REFUSAL.noWater)
    expect(needsFishingLesson(ctx.doc)).toBe(true)
    cast({ ...ctx, waterBiome: 'rio' })
    expect(needsFishingLesson(ctx.doc)).toBe(false)
    const experienced = farm()
    reelPerfect(experienced, cast(experienced))
    experienced.doc.story.seen = []
    expect(needsFishingLesson(experienced.doc)).toBe(false)
  })
})

describe('casting', () => {
  it('spends the cast energy, gives casting XP to the Nível and rolls the bite into the doc', () => {
    const ctx = farm()
    const line = cast(ctx)
    expect(ctx.doc.energy.current).toBe(100 - CAST_ENERGY)
    expect(ctx.doc.progress.xp).toBeCloseTo(sideWorkXp(1, CAST_ENERGY))
    expect(line.biteAt).toBe(T0 + CAST_FLIGHT_MS + (BITE_WAIT_MS[0] + BITE_WAIT_MS[1]) / 2)
    expect(line.fishId).toBe('lambari')
    expect(line.spot).toBe('rio')
    expect(ctx.doc.fishing.cast).toEqual(line)
  })

  it('gets a bite sooner while it rains over the water (#305)', () => {
    const dry = castLine(farm())
    const wet = castLine(farm(), true)
    if (typeof dry === 'string' || typeof wet === 'string') throw new Error('cast refused')
    const wait = (line: typeof dry) => line.biteAt - T0 - CAST_FLIGHT_MS
    expect(wait(wet)).toBe(Math.round(wait(dry) * RAIN_BITE_WAIT_SHARE))
    expect(wait(wet)).toBeLessThan(wait(dry))
  })

  it('fishes the biome home spot: campo has no water, serra and mata wait for their Nível (#404)', () => {
    expect(castLine(farm('campo'))).toBe(FARM_REFUSAL.noWater)
    for (const [biome, opens] of [
      ['serra', 5],
      ['mata', 12],
    ] as const) {
      const below = farm(biome)
      below.doc.progress.level = opens - 1
      expect(castLine(below)).toBe(FARM_REFUSAL.spotLocked)
      const at = farm(biome)
      at.doc.progress.level = opens
      at.doc.tools.tiers.vara = 1
      expect(cast(at).spot).toBe(biome === 'serra' ? 'corredeira' : 'lagoa')
    }
  })

  it("fishes a visited friend's water at the visitor's own Nível (#405)", () => {
    // A campo player has no water at home; at a serra friend's they fish the corredeira once their Nível opens it.
    const visitor = { ...farm('campo'), waterBiome: 'serra' as Biome }
    visitor.doc.progress.level = 4
    expect(castLine(visitor)).toBe(FARM_REFUSAL.spotLocked)
    visitor.doc.progress.level = 5
    visitor.doc.tools.tiers.vara = 1
    expect(cast(visitor).spot).toBe('corredeira')
    // A rio player visiting a campo farm finds no water there.
    expect(castLine({ ...farm('rio'), waterBiome: 'campo' })).toBe(FARM_REFUSAL.noWater)
  })

  it('fishes the Rio da estrada off any farm, gated by its Nível, whatever water the player has at home (#275)', () => {
    const angler = { ...farm('campo'), spot: PUBLIC_SPOT }
    angler.doc.progress.level = SPOTS.find((s) => s.id === PUBLIC_SPOT)!.level - 1
    expect(castLine(angler)).toBe(FARM_REFUSAL.spotLocked)
    angler.doc.progress.level += 1
    expect(cast(angler).spot).toBe(PUBLIC_SPOT)
  })

  it('opens every spot at its Nível: rio 1, corredeira 5, lagoa 12, estrada 18, barco 30', () => {
    const doc = farm().doc
    for (const [spot, opens] of Object.entries({ rio: 1, corredeira: 5, lagoa: 12, estrada: 18, barco: 30 })) {
      expect(SPOTS.find((s) => s.id === spot)?.level).toBe(opens)
      doc.progress.level = Math.max(1, opens - 1)
      expect(spotLockedUntil(doc, spot as never)).toBe(opens > 1 ? opens : null)
      doc.progress.level = opens
      expect(spotLockedUntil(doc, spot as never)).toBeNull()
    }
  })

  it('bites every fish of the Rio da estrada table as soon as it opens', () => {
    const table = FISH.filter((f) => f.spots[PUBLIC_SPOT]).map((f) => f.id)
    const bites = new Set([false, true].flatMap((night) => bitePool(PUBLIC_SPOT, 'bambu', night).map(([f]) => f.id)))
    expect([...bites].sort()).toEqual(table.sort())
  })

  it('refuses without energy', () => {
    const ctx = farm()
    ctx.doc.energy.current = 1
    expect(castLine(ctx)).toBe(FARM_REFUSAL.noEnergy)
  })

  it('refuses to cast with no free slot in the Bolsa, spending nothing (#410)', () => {
    const ctx = farm()
    fillBag(ctx.doc)
    expect(castLine(ctx)).toBe(FARM_REFUSAL.bagFull)
    expect(ctx.doc.energy.current).toBe(100)
    expect(ctx.doc.fishing.cast).toBeNull()
  })

  it('bites night fish at night', () => {
    const night = { ...farm('rio', [0.5, 0.55, 0.1, 0.1]), now: Date.UTC(2026, 11, 7, 2) }
    expect(cast(night).fishId).toBe('bagre')
  })
})

describe('reeling in', () => {
  it('lands a fish played well: bag, album, first-catch XP, stars come from care and the roll', () => {
    const ctx = farm()
    const line = cast(ctx)
    const xpBefore = farmXp(ctx.doc)
    const result = reelPerfect(ctx, line)
    expect(result).toMatchObject({ landed: true, perfect: true, firstCatch: true, record: true })
    // Quality roll 0.5 is outside the star chance, even after a perfect catch.
    expect(result.quality).toBe(0)
    expect(countOf(ctx.doc.inventory, 'peixe-lambari', 0)).toBe(1)
    expect(ctx.doc.fishing.cast).toBeNull()
    expect(ctx.doc.fishing.album.lambari).toEqual({ caught: 1, bestCm: result.sizeCm, bestQuality: 0 })
    // Lambari is difficulty 1: no difficulty bonus, only the first catch.
    expect(farmXp(ctx.doc) - xpBefore).toBeCloseTo(sideWorkXp(1, FIRST_CATCH_ENERGY))
    expect(result.xp).toBeCloseTo(sideWorkXp(1, FIRST_CATCH_ENERGY))
  })

  it('gives a landed fish its difficulty share of the cast XP, and the first catch once', () => {
    for (const difficulty of [1, 2, 3, 4, 5]) {
      expect(catchXp(12, difficulty, false)).toBeCloseTo(
        sideWorkXp(12, CAST_ENERGY) * CATCH_BONUS_BY_DIFFICULTY[difficulty]!,
      )
    }
    expect(catchXp(12, 3, true) - catchXp(12, 3, false)).toBeCloseTo(sideWorkXp(12, FIRST_CATCH_ENERGY))
  })

  it('hooks within the same bite window at every Nível', () => {
    for (const level of [1, 30]) {
      const ctx = farm()
      ctx.doc.progress.level = level
      const line = cast(ctx)
      expect(reelPerfect(ctx, line, BITE_WINDOW_MS).landed).toBe(true)
      const late = farm()
      late.doc.progress.level = level
      const lateLine = cast(late)
      expect(
        reelIn({ ...late, now: lateLine.biteAt + BITE_WINDOW_MS + 1 }, { hookMs: BITE_WINDOW_MS + 1, taps: [] }),
      ).toMatchObject({ escape: ESCAPE.late })
    }
  })

  it('keeps the album best and counts each catch', () => {
    const ctx = farm('rio', [0.5, 0, 0.25, 0.9, 0.5, 0, 0.3, 0.1])
    reelPerfect(ctx, cast(ctx))
    const second = reelPerfect(ctx, cast(ctx))
    expect(second).toMatchObject({ firstCatch: false, record: false })
    expect(ctx.doc.fishing.album.lambari?.caught).toBe(2)
  })

  it('loses the fish on a tap before the bite or after the bite window', () => {
    const early = farm()
    const line = cast(early)
    expect(reelIn({ ...early, now: line.biteAt }, { hookMs: -100, taps: [] })).toMatchObject({
      landed: false,
      escape: ESCAPE.early,
    })
    const late = farm()
    const lateLine = cast(late)
    expect(reelIn({ ...late, now: lateLine.biteAt + 2000 }, { hookMs: 2000, taps: [] })).toMatchObject({
      escape: ESCAPE.late,
    })
    expect(late.doc.fishing.cast).toBeNull()
  })

  it('lets a landed fish go when the Bolsa filled while the line was out (#410)', () => {
    const ctx = farm()
    const line = cast(ctx)
    fillBag(ctx.doc)
    const album = { ...ctx.doc.fishing.album }
    expect(reelPerfect(ctx, line)).toMatchObject({ landed: false, escape: ESCAPE.bagFull })
    expect(ctx.doc.fishing.album).toEqual(album)
    expect(ctx.doc.fishing.cast).toBeNull()
  })

  it('loses the fish when the fight is lost', () => {
    const ctx = farm()
    const line = cast(ctx)
    expect(reelIn({ ...ctx, now: line.biteAt + 60_000 }, { hookMs: 100, taps: [] })).toMatchObject({
      landed: false,
      escape: ESCAPE.fought,
    })
  })

  it('records a fought escape once and still awards the first catch later', () => {
    const ctx = farm()
    const lose = () => {
      const line = cast(ctx)
      reelIn({ ...ctx, now: line.biteAt + 60000 }, { hookMs: 100, taps: [] })
    }
    lose()
    expect(ctx.doc.fishing.album.lambari).toEqual({ caught: 0, bestCm: 0, bestQuality: 0 })
    ctx.random = () => 0
    const result = reelPerfect(ctx, cast(ctx))
    expect(result).toMatchObject({ landed: true, firstCatch: true, record: true, quality: 3 })
    const saved = { ...ctx.doc.fishing.album.lambari }
    lose()
    expect(ctx.doc.fishing.album.lambari).toEqual(saved)
  })

  it('refuses a fight reported before it could have ended, and keeps the line', () => {
    const ctx = farm()
    const line = cast(ctx)
    const fish = fishOf(line.fishId)!
    const taps = perfectTaps(fish, line.seed, rodOfDoc(ctx.doc))
    const { endMs } = replayFight(fish, line.seed, taps, rodOfDoc(ctx.doc))
    const tooEarly = line.biteAt + 100 + endMs - REEL_EARLY_SLACK_MS - 1
    expect(reelIn({ ...ctx, now: tooEarly }, { hookMs: 100, taps })).toBe(FARM_REFUSAL.tooSoon)
    expect(ctx.doc.fishing.cast).toEqual(line)
  })

  it('lets a line go after it sat too long, and refuses with no line', () => {
    const ctx = farm()
    const line = cast(ctx)
    expect(reelIn({ ...ctx, now: line.biteAt + LINE_LASTS_MS + 1 }, { hookMs: 100, taps: [] })).toMatchObject({
      escape: ESCAPE.gone,
    })
    expect(reelIn(ctx, { hookMs: 0, taps: [] })).toBe(FARM_REFUSAL.notFishing)
  })
})

describe('fish items', () => {
  it('are sellable bag items priced by the catalogue', () => {
    expect(itemInfo('peixe-lambari')).toMatchObject({ kind: 'fish', name: 'Lambari', sellPrice: 6 })
    expect(isSellableItem('peixe-lambari')).toBe(true)
    expect(isSellableItem('semente-milho')).toBe(false)
  })
})

describe('gear at cast time (#328)', () => {
  it('spends one worm only on landing, never on a miss, with no quality or species bonus', () => {
    const dry = farm()
    const normal = cast(dry)
    const ctx = farm()
    addItem(ctx.doc.inventory, 'isca-minhoca', 1)
    expect(equipFishingGear(ctx.doc, 'isca-minhoca', ctx.now)).toBeNull()
    const early = cast(ctx)
    expect(early.biteAt).toBeLessThan(normal.biteAt)
    expect(early.fishId).toBe(normal.fishId)
    expect(reelIn(ctx, { hookMs: -1, taps: [] })).toMatchObject({ landed: false })
    expect(countOf(ctx.doc.inventory, 'isca-minhoca')).toBe(1)
    const retry = cast(ctx)
    expect(reelPerfect(ctx, retry).quality).toBe(reelPerfect(dry, normal).quality)
    expect(countOf(ctx.doc.inventory, 'isca-minhoca')).toBe(0)
    expect(ctx.doc.fishing.bait).toBeUndefined()
  })
  it.each([
    ['isca-tucunare', 0],
    ['isca-tucunare', 1],
  ] as const)('keeps %s when no target can bite', (bait, tier) => {
    const ctx = farm()
    ctx.doc.progress.level = 18
    ctx.doc.tools.tiers.vara = tier
    addItem(ctx.doc.inventory, bait, 1)
    equipFishingGear(ctx.doc, bait, ctx.now)
    const line = cast(ctx)
    expect(line.bait).toBeUndefined()
    expect(reelPerfect(ctx, line).landed).toBe(true)
    expect(countOf(ctx.doc.inventory, bait)).toBe(1)
  })
  it('rejects swapping rods or bait during the fight and consumes a bait attracting an eligible species', () => {
    const ctx = farm()
    ctx.doc.progress.level = 12
    for (const id of ['ferramenta-vara-bronze', 'isca-massa']) addItem(ctx.doc.inventory, id, 1)
    equipFishingGear(ctx.doc, 'isca-massa', ctx.now)
    const line = cast(ctx)
    expect(line.bait).toBe('isca-massa')
    expect(equipFishingGear(ctx.doc, 'ferramenta-vara-bronze', ctx.now)).toBe('casting')
    expect(equipFishingGear(ctx.doc, 'isca-massa', ctx.now)).toBe('casting')
    expect(ctx.doc.tools.tiers.vara).toBe(0)
    expect(reelPerfect(ctx, line).landed).toBe(true)
    expect(countOf(ctx.doc.inventory, 'isca-massa')).toBe(0)
    expect(equipFishingGear(ctx.doc, 'ferramenta-vara-bronze', ctx.now)).toBeNull()
    expect(ctx.doc.tools.tiers.vara).toBe(1)
  })
})

it('uses harvest care, level cap and luck for quality independently of fish size', () => {
  const pacu = fishOf('pacu')!
  expect(fishQuality(pacu, 24, 1, 0)).toBe(3)
  expect(fishQuality(pacu, 24, 0.89, 0)).toBe(2)
  expect(fishQuality(pacu, 24, 0.49, 0)).toBe(0)
  expect(fishQuality(pacu, 24, 1, 0.21)).toBe(0)
  expect(fishQuality(pacu, 25, 1, 0.21)).toBe(1)
  expect(fishQuality(pacu, 45, 1, 0.41)).toBe(0)
  expect(fishQuality(pacu, 45, 1, 0.41, 0.05)).toBe(1)
})
