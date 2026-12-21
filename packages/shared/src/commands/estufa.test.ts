import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { waterBica } from '../farming/bica'
import {
  buySeed,
  cropGrownMs,
  FARM_REFUSAL,
  harvestPlot,
  plantSeed,
  tillPlot,
  waterPlot,
  type FarmContext,
} from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { cropById } from '../items/catalogue'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc } from '../player/PlayerDoc'
import { seasonGrowth } from '../seasons/seasonGrowth'
import { checkTheft } from '../social/theft'
import { canPlaceHere } from '../layout/decoration'
import { INTERIOR_MAP } from '../maps/mapIds'
import { PredictedFarm } from './PredictedFarm'
import { executeFarmCommand } from './farmState'
import { estufaContext, runEstufaCommand } from './estufa'

const now = Date.UTC(2026, 11, 6, 12)
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const cell = { u: 1, v: 1 }

function farm(id = 'owner'): FarmContext {
  const doc = createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
  doc.wallet.reis = 100
  doc.repairs.estufa = 1
  return { doc, ground: new Ground(tileset, 6, 6), now, growth: seasonGrowth('campo'), random: () => 0.001 }
}

function grow(ctx: FarmContext, cropId: string) {
  const seedId = cropById(cropId)!.seedId
  buySeed(ctx.doc, seedId, 1)
  expect(runEstufaCommand(ctx, 'owner', { type: 'till', ...cell }).refusal).toBeNull()
  expect(runEstufaCommand(ctx, 'owner', { type: 'plant', seedId, ...cell }).refusal).toBeNull()
  expect(runEstufaCommand(ctx, 'owner', { type: 'water', ...cell }).refusal).toBeNull()
}

describe('estufa (#276)', () => {
  it('requires a completed repair and refuses visitors and the path, including area tools', () => {
    const ctx = farm()
    const till = { type: 'till', ...cell } as const
    delete ctx.doc.repairs.estufa
    expect(runEstufaCommand(ctx, 'owner', till).refusal).toBe(FARM_REFUSAL.locked)
    ctx.doc.repairs.estufa = 1
    expect(runEstufaCommand(ctx, 'visitor', till).refusal).toBe(FARM_REFUSAL.locked)
    for (const u of [0, 1.2, 4])
      expect(runEstufaCommand(ctx, 'owner', { ...till, u }).refusal).toBe(FARM_REFUSAL.outsideGarden)
    expect(ctx.doc.estufa).toBeUndefined()
    expect(canPlaceHere(INTERIOR_MAP.estufa, 'prensa')).toBe(false)
    ctx.doc.tools.tiers.enxada = 1
    expect(runEstufaCommand(ctx, 'owner', { ...till, area: { shape: 'line', axis: 'u' } }).worked).toEqual([
      cell,
      { u: 2, v: 1 },
    ])
  })

  it('keeps December lettuce at full speed and three stars while the garden slows and caps it', () => {
    const ctx = farm()
    const lettuce = cropById('alface')!
    grow(ctx, 'alface')
    buySeed(ctx.doc, lettuce.seedId, 1)
    tillPlot(ctx, 1, 1)
    plantSeed(ctx, 1, 1, lettuce.seedId)
    waterPlot(ctx, 1, 1)
    ctx.now += lettuce.growMs
    expect(harvestPlot(ctx, 1, 1)).toBe(FARM_REFUSAL.notRipe)
    expect(runEstufaCommand(ctx, 'owner', { type: 'harvest', ...cell }).harvest).toMatchObject({
      itemId: 'alface',
      quality: 3,
    })
    ctx.now += lettuce.growMs
    expect(harvestPlot(ctx, 1, 1)).toMatchObject({ itemId: 'alface', quality: 2 })
  })

  it('preserves soil, crop and water through both upgrades and adds untouched grass', () => {
    const ctx = farm()
    grow(ctx, 'alface')
    ctx.now += 5000
    const before = cloneDoc(ctx.doc.estufa)
    for (const level of [2, 3]) {
      ctx.doc.repairs.estufa = level
      const room = estufaContext(ctx)!
      expect(room.ground.width).toBe(level + 4)
      expect(room.ground.terrainOf(1, 1)).toBe(GROUND_TERRAIN.tilled)
      expect(cropGrownMs(room, 1, 1)).toBe(5000)
      expect(ctx.doc.estufa).toEqual(before)
      const side = level + 2
      for (let i = 1; i <= side; i++) {
        expect(room.ground.terrainOf(i, side)).toBe(GROUND_TERRAIN.grass)
        expect(room.ground.terrainOf(side, i)).toBe(GROUND_TERRAIN.grass)
      }
    }
  })

  it('does not receive outdoor rain or the bica morning fill at matching coordinates', () => {
    const ctx = farm()
    ctx.doc.repairs.bica = 3
    ctx.doc.tiles['1,1'] = { tilled: true, crop: null, wetUntil: 0 }
    runEstufaCommand(ctx, 'owner', { type: 'till', ...cell, rainAt: now })
    waterBica({ ...ctx, fieldOrigin: { u: 0, v: 0 } }, now)
    expect(ctx.doc.tiles['1,1']!.wetUntil).toBeGreaterThan(now)
    expect(ctx.doc.estufa!['1,1']!.wetUntil).toBe(0)
  })

  it('replays the plot group the server saw, even when the farmer has already left', () => {
    const ctx = farm()
    const player = new PredictedFarm(ctx.doc, ctx.ground, now)
    player.enterArea({ mapId: INTERIOR_MAP.estufa, x: 1.5, y: 1.5 })
    const command = { type: 'till', ...cell } as const
    expect(player.run(command, now).seq).toBe(1)
    expect(player.state.doc.estufa?.['1,1']?.tilled).toBe(true)
    player.enterArea(ctx.doc.location)
    const { applied } = executeFarmCommand(ctx, command, now, 1, Math.random, true)
    expect(player.confirm(applied).outcome.refusal).toBeNull()
    expect(player.state.doc).toEqual(ctx.doc)
    expect(player.state.doc.tiles).toEqual({})
  })

  it('applies the same theft rules to the indoor crop only', () => {
    const ctx = farm()
    const thief = farm('friend').doc
    ctx.doc.progress.level = thief.progress.level = 8
    grow(ctx, 'rabanete')
    ctx.now += cropById('rabanete')!.growMs
    const room = estufaContext(ctx)!
    expect(checkTheft(room, thief, 1, 1)).toBeNull()
    const owner = new PredictedFarm(ctx.doc, ctx.ground, ctx.now)
    const command = { type: 'robbed', ...cell, thief: 'friend', away: false } as const
    const { applied, outcome } = executeFarmCommand(ctx, command, ctx.now, undefined, () => 0.04, true)
    expect(applied.rolls).toEqual([0.04])
    expect(outcome.stolen).toMatchObject({ itemId: 'rabanete', qty: 3 })
    expect(owner.confirm(applied).outcome.stolen).toEqual(outcome.stolen)
    expect(owner.state.doc).toEqual(ctx.doc)
    expect(owner.confirm(applied).outcome.stolen).toBeUndefined()
    expect(owner.state.doc.steal.lostToday.count).toBe(1)
    expect(ctx.doc.estufa!['1,1']!.crop).toBeNull()
    expect(ctx.doc.tiles).toEqual({})
  })
})
