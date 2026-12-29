import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { FARM_COMMAND } from '../commands/farmCommand'
import { executeFarmCommand, replayFarmCommand } from '../commands/farmState'
import { LUCK } from '../constants/luck'
import { REPUTATION_POINTS } from '../constants/reputation'
import { THEFT } from '../constants/theft'
import { DAY_MS, MINUTE_MS } from '../constants/time'
import { harvestPlot, type FarmContext } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { cropById } from '../items/catalogue'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { tileKey, type PlayerDoc } from '../player/PlayerDoc'
import { blessPlot, checkLuck, creditLuck, LUCK_REFUSAL, luckOutlook } from './luck'
import { THEFT_SCENE } from '../village/theftLetters'
import { reputationOf } from './reputation'
import { robPlot } from './theft'

const T0 = Date.UTC(2026, 11, 6, 12)
const RIPE = T0 + DAY_MS
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const rabanete = cropById('rabanete')!

function player(id: string): PlayerDoc {
  return createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: `Sítio ${id}`, biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
}

function plantRadish({ doc, now }: FarmContext, u: number): void {
  doc.tiles[tileKey(u, 1)] = {
    tilled: true,
    wetUntil: now + DAY_MS,
    crop: { cropId: rabanete.id, plantedAt: now, grownMs: 0, checkedAt: now },
  }
}

/** A farm with `count` radishes just planted on row 1; the dice never give a star. */
function growingFarm(count: number, random = () => 0.999): FarmContext {
  const doc = player('dona')
  doc.progress.level = THEFT.minLevel
  const ctx: FarmContext = { doc, ground: new Ground(tileset, 32, 8), now: T0, random }
  for (let u = 0; u < count; u++) plantRadish(ctx, u)
  return ctx
}

/** The friend throws it on (u, 1), as the room does. */
function throwLuck(owner: FarmContext, friend: PlayerDoc, u: number): string | null {
  const refusal = checkLuck(owner, friend, u, 1) ?? blessPlot(owner, u, 1, 'Rosa', false)
  if (!refusal) creditLuck(friend, owner.doc.id, owner.now)
  return refusal
}

describe('good luck powder between friends (#359)', () => {
  it('takes only a plant still growing, once until it is harvested, then the next one planted there', () => {
    const farm = growingFarm(1)
    expect(throwLuck(farm, player('rosa'), 2)).toBe(LUCK_REFUSAL.nothingGrows)
    expect(throwLuck(farm, player('rosa'), 0)).toBeNull()
    expect(throwLuck(farm, player('bento'), 0)).toBe(LUCK_REFUSAL.alreadyLucky)
    const ripe = { ...farm, now: RIPE }
    expect(throwLuck(ripe, player('bento'), 0)).toBe(LUCK_REFUSAL.ripe)
    harvestPlot(ripe, 0, 1)
    plantRadish(ripe, 0)
    expect(throwLuck(ripe, player('bento'), 0)).toBeNull()
  })

  it('gives the harvest a star where the dice gave none, whoever takes it, and never takes one away', () => {
    const plain = growingFarm(1)
    expect(harvestPlot({ ...plain, now: RIPE }, 0, 1)).toMatchObject({ quality: 0 })
    const lucky = growingFarm(2)
    blessPlot(lucky, 0, 1, 'Rosa', false)
    blessPlot(lucky, 1, 1, 'Rosa', false)
    const ripe = { ...lucky, now: RIPE }
    expect(harvestPlot(ripe, 0, 1)).toMatchObject({ quality: LUCK.minStars })
    expect(robPlot(ripe, 1, 1, 'Rosa', false)).toMatchObject({ quality: LUCK.minStars })
    const bestDice = () => 0
    const best = growingFarm(2, bestDice)
    best.doc.progress.level = 30
    blessPlot(best, 0, 1, 'Rosa', false)
    const [blessed, untouched] = [0, 1].map((u) => harvestPlot({ ...best, now: RIPE }, u, 1))
    expect(untouched).toMatchObject({ quality: expect.toSatisfy((stars: number) => stars > LUCK.minStars) })
    expect(blessed).toMatchObject({ quality: (untouched as { quality: number }).quality })
  })

  it('lets each friend throw 3 a day on a farm and a farm take 15, until midnight', () => {
    const farm = growingFarm(20)
    const friends = Array.from({ length: 6 }, (_, i) => player(`amigo-${i}`))
    let u = 0
    for (const friend of friends.slice(0, 5)) {
      for (let i = 0; i < LUCK.perFriendFarmDay; i++) expect(throwLuck(farm, friend, u++)).toBeNull()
      expect(throwLuck(farm, friend, u)).toBe(LUCK_REFUSAL.friendLimit)
    }
    expect(u).toBe(LUCK.perFarmDay)
    const late = friends[5]!
    expect(throwLuck(farm, late, u)).toBe(LUCK_REFUSAL.farmLimit)
    const other = growingFarm(1)
    other.doc.id = 'outra'
    expect(throwLuck(other, friends[0]!, 0)).toBeNull()

    const nextDay = T0 + DAY_MS
    expect(luckOutlook('dona', 0, friends[0]!, nextDay)).toEqual({ left: LUCK.perFriendFarmDay, block: null })
    const tomorrow = { ...farm, now: nextDay }
    plantRadish(tomorrow, u)
    expect(throwLuck(tomorrow, late, u)).toBeNull()
    expect(farm.doc.luck.received.count).toBe(1)
  })

  it('tells how many are left, the farm counted', () => {
    const friend = player('rosa')
    expect(luckOutlook('dona', LUCK.perFarmDay - 2, friend, T0)).toEqual({ left: 2, block: null })
    expect(luckOutlook('dona', LUCK.perFarmDay, friend, T0)).toEqual({ left: 0, block: LUCK_REFUSAL.farmLimit })
  })

  it('gives the friend a good name for the first of the day alone, whatever the farm, and nothing else', () => {
    const friend = player('rosa')
    const before = { progress: { ...friend.progress }, wallet: { ...friend.wallet }, bag: [...friend.inventory] }
    creditLuck(friend, 'dona', T0)
    creditLuck(friend, 'dona', T0 + MINUTE_MS)
    creditLuck(friend, 'outra', T0 + 2 * MINUTE_MS)
    expect(reputationOf(friend, T0 + 2 * MINUTE_MS)).toBe(REPUTATION_POINTS.luck)
    expect({ progress: friend.progress, wallet: friend.wallet, bag: friend.inventory }).toEqual(before)
    creditLuck(friend, 'outra', T0 + DAY_MS)
    expect(friend.reputation).toBeGreaterThan(REPUTATION_POINTS.luck)
    // Only the farms of today are kept.
    expect(Object.keys(friend.luck.thrown)).toEqual(['outra'])
  })

  it("replays on the owner's screen as the server ran it", () => {
    const server = growingFarm(1)
    const screen = { ...server, doc: JSON.parse(JSON.stringify(server.doc)) as PlayerDoc }
    const { outcome, applied } = executeFarmCommand(
      server,
      { type: FARM_COMMAND.blessed, u: 0, v: 1, friend: 'Rosa', away: true },
      T0,
    )
    expect(outcome.refusal).toBeNull()
    replayFarmCommand(screen, applied)
    expect(screen.doc.tiles).toEqual(server.doc.tiles)
    expect(screen.doc.luck).toEqual(server.doc.luck)
  })

  it('keeps for Danilo who threw it while the owner was away, a line for each friend, until the note is read', () => {
    const farm = growingFarm(4)
    blessPlot(farm, 0, 1, 'Rosa', false)
    expect(farm.doc.luck.whileAway).toEqual([])
    blessPlot(farm, 1, 1, 'Rosa', true)
    blessPlot(farm, 2, 1, 'Rosa', true, [THEFT_SCENE.rain])
    blessPlot(farm, 3, 1, 'Caio', true)
    expect(farm.doc.luck.whileAway).toEqual([
      { name: 'Rosa', qty: 2, scenes: [THEFT_SCENE.rain] },
      { name: 'Caio', qty: 1 },
    ])
    executeFarmCommand(farm, { type: FARM_COMMAND.readThefts }, T0)
    expect(farm.doc.luck.whileAway).toEqual([])
  })
})
