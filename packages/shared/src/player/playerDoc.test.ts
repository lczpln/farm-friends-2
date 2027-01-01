import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { START_ENERGY_MAX, STARTING_REIS } from '../constants/player'
import { createPlayerDoc } from './createPlayerDoc'
import { PLAYER_DOC_VERSION } from './PlayerDoc'
import { pescaConversionXp, upgradePlayerDoc } from './upgradePlayerDoc'
import { totalXpToReach } from '../progress/level'
import { maxEnergyForLevel } from '../energy/energy'
import { isLayoutEmpty } from '../layout/layout'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'
import { emptyStall } from '../stall/emptyStall'
import { TOUR_FIRST_STEP, TOUR_STEP } from '../tour/firstDayTour'

const NOW = Date.UTC(2026, 11, 6, 12)

function newDoc() {
  return createPlayerDoc({
    id: 'user-1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio da Serra', biome: 'serra', world: { x: 10, y: 20 } },
    spawn: { mapId: 'farm', x: 4, y: 6 },
    now: NOW,
  })
}

/** A doc of someone who played before the tour existed: every upgrade puts them past it. */
function playedDoc() {
  return { ...newDoc(), tour: { step: TOUR_STEP.done } }
}

describe('createPlayerDoc', () => {
  it('starts at the current version with full energy, level 1 and no crafts (#404)', () => {
    const doc = newDoc()
    expect(doc.v).toBe(PLAYER_DOC_VERSION)
    expect(doc.inventory).toEqual([{ itemId: 'ferramenta-vara', quality: 0, qty: 1 }])
    expect(doc.energy).toEqual({ current: START_ENERGY_MAX, max: START_ENERGY_MAX, updatedAt: NOW, sleep: null })
    expect(doc.progress.level).toBe(1)
    expect(doc).not.toHaveProperty('crafts')
    expect(doc.wallet.reis).toBe(STARTING_REIS)
    expect(doc.wallet.reis).toBe(50)
    expect(doc.reputation).toBe(0)
  })

  it('leaves eligibility to the current level', () => {
    expect(newDoc().steal).not.toHaveProperty('protectedUntil')
  })

  it("starts Tio Cedinho's tour at its first step", () => {
    expect(newDoc().tour).toEqual({ step: TOUR_FIRST_STEP })
  })

  it('survives a JSON round trip unchanged, as JSONB storage needs', () => {
    const doc = newDoc()
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc)
  })
})

describe('upgradePlayerDoc', () => {
  it('gives a v45 save an empty list of crafts at the forge and leaves her other orders alone', () => {
    const doc = playedDoc()
    doc.forge.orders = [{ tool: 'enxada', tier: 1, day: 20_000 }]
    const forge: Partial<typeof doc.forge> = { ...doc.forge }
    delete forge.crafts
    expect(upgradePlayerDoc({ ...doc, v: 45, forge })).toEqual(doc)
  })

  it('starts a v33 save with nobody muted and keeps the mutes made since (#662)', () => {
    const doc = playedDoc()
    const old: Record<string, unknown> = { ...doc, v: 33 }
    delete old.voiceMutes
    expect(upgradePlayerDoc(old)).toEqual(doc)
    doc.voiceMutes = ['user-2']
    expect(upgradePlayerDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc)
  })

  it('starts an existing farm with an empty bench and preserves learned recipes and crafts across reload', () => {
    const doc = playedDoc()
    const old: Record<string, unknown> = { ...doc, v: 31 }
    delete old.bench
    delete old.recipes
    expect(upgradePlayerDoc(old)).toEqual(doc)
    doc.recipes = ['moedor']
    doc.bench = { machine: 'moedor', startedAt: 1, readyAt: 7200001 }
    expect(upgradePlayerDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc)
  })
  it('loads a v30 farm without a pending construction plan', () => {
    const doc = playedDoc()
    const old: Record<string, unknown> = { ...doc, v: 30 }
    delete old.buildPlan
    expect(upgradePlayerDoc(old)).toEqual(doc)
  })

  it('adds empty fishing orders to an old v29 save without changing its equipped bait', () => {
    const doc = playedDoc()
    doc.fishing.bait = 'isca-minhoca'
    const fishing = { cast: null, album: {}, bait: doc.fishing.bait }
    expect(upgradePlayerDoc({ ...doc, v: 29, fishing })).toEqual(doc)
  })
  it.each([
    [0, 'ferramenta-vara'],
    [1, 'ferramenta-vara-bronze'],
    [2, 'ferramenta-vara-prata'],
    [3, 'ferramenta-vara-ouro'],
  ] as const)('materialises tier %i without displacing a full bag or chest, even across reloads', (tier, itemId) => {
    const old = newDoc()
    old.tools.tiers.vara = tier
    const inventory = Array.from({ length: 20 }, (_, i) => ({ itemId: 'item-' + i, quality: 0, qty: 1 }))
    const chest = Array.from({ length: 20 }, (_, i) => ({ itemId: 'stored-' + i, quality: 0, qty: 1 }))
    const raw = { ...old, v: 28, inventory, chest }
    const before = JSON.stringify(raw)
    const upgraded = upgradePlayerDoc(raw)
    const rods = [...new Set(['ferramenta-vara', itemId])].map((id) => ({ itemId: id, quality: 0, qty: 1 }))
    expect(JSON.stringify(raw)).toBe(before)
    expect(upgraded.inventory).toEqual([...inventory, ...rods])
    expect(upgraded.chest).toEqual(chest)
    expect(upgradePlayerDoc(JSON.parse(JSON.stringify(upgraded)))).toEqual(upgraded)
    expect(upgradePlayerDoc({ ...upgraded, v: 28 })).toEqual(upgraded)
  })

  it('leaves existing rods in place on upgrade', () => {
    const old = newDoc()
    old.tools.tiers.vara = 1
    old.chest = old.inventory
    old.inventory = [{ itemId: 'ferramenta-vara-bronze', quality: 0, qty: 1 }]
    expect(upgradePlayerDoc({ ...old, v: 28 })).toEqual(old)
  })

  it('upgrades a version 1 doc: no line in the water and an empty album', () => {
    const v1: Record<string, unknown> = { ...playedDoc(), v: 1 }
    delete v1.fishing
    expect(upgradePlayerDoc(v1)).toEqual(playedDoc())
  })

  it('upgrades a version 2 doc: nothing cut yet and a wooden foice', () => {
    const doc = playedDoc()
    const tiers: Partial<typeof doc.tools.tiers> = { ...doc.tools.tiers }
    delete tiers.foice
    const v2: Record<string, unknown> = { ...doc, v: 2, clearedPieces: [], tools: { ...doc.tools, tiers } }
    delete v2.wilds
    expect(upgradePlayerDoc(v2)).toEqual(doc)
  })

  it('upgrades a version 3 doc: an old payout counts as told, with no items', () => {
    const doc = playedDoc()
    doc.shipping.lastPayout = { day: 20431, reis: 300, items: [], seen: true }
    const v3: Record<string, unknown> = {
      ...doc,
      v: 3,
      shipping: { ...doc.shipping, lastPayout: { day: 20431, reis: 300 } },
    }
    expect(upgradePlayerDoc(v3)).toEqual(doc)
  })

  it('upgrades a version 4 doc: every wild thing stands at the map spot (at: null)', () => {
    const doc = playedDoc()
    doc.wilds[7] = { stage: null, hits: 0, regrowAt: 99, at: null }
    const v4: Record<string, unknown> = { ...doc, v: 4, wilds: { 7: { stage: null, hits: 0, regrowAt: 99 } } }
    expect(upgradePlayerDoc(v4)).toEqual(doc)
  })

  it('upgrades a version 5 doc: rocks start growing from the next time the farm is seen', () => {
    const v5: Record<string, unknown> = { ...playedDoc(), v: 5 }
    delete v5.wildGrowth
    expect(upgradePlayerDoc(v5)).toEqual(playedDoc())
    expect(playedDoc().wildGrowth).toEqual({ drawnHour: null, nextId: GROWN_WILD_FIRST_ID })
  })

  it('upgrades a version 6 doc: no mine rock hit yet', () => {
    const v6: Record<string, unknown> = { ...playedDoc(), v: 6 }
    delete v6.mine
    expect(upgradePlayerDoc(v6)).toEqual(playedDoc())
  })

  it('upgrades a version 7 doc: the seed crate has drawn nothing yet', () => {
    const v7: Record<string, unknown> = { ...playedDoc(), v: 7 }
    delete v7.seedCrate
    expect(upgradePlayerDoc(v7)).toEqual(playedDoc())
  })

  it('upgrades a version 8 doc: whoever already played never sees the tour', () => {
    const v8: Record<string, unknown> = { ...newDoc(), v: 8 }
    delete v8.tour
    expect(upgradePlayerDoc(v8)).toEqual(playedDoc())
  })

  it('upgrades a version 9 doc: no coop built yet (size 0)', () => {
    const v9: Record<string, unknown> = { ...playedDoc(), v: 9 }
    delete v9.coop
    const doc = upgradePlayerDoc(v9)
    expect(doc).toEqual(playedDoc())
    expect(doc.coop.size).toBe(0)
  })

  it("upgrades a version 10 doc: no barn built yet, and the coop's meal day becomes the farm's", () => {
    const v10: Record<string, unknown> = { ...playedDoc(), v: 10 }
    v10.coop = { ...playedDoc().coop, mealDay: 12 }
    delete v10.barn
    delete v10.mealDay
    const doc = upgradePlayerDoc(v10)
    expect(doc).toEqual({ ...playedDoc(), mealDay: 12 })
    expect(doc.barn.size).toBe(0)
  })

  it('upgrades a version 11 doc: nothing moved or placed on the farm', () => {
    const v11: Record<string, unknown> = { ...playedDoc(), v: 11 }
    delete v11.layout
    const doc = upgradePlayerDoc(v11)
    expect(doc).toEqual(playedDoc())
    expect(isLayoutEmpty(doc.layout)).toBe(true)
  })

  it('upgrades a version 12 doc: nothing given at the chapel yet', () => {
    const v12: Record<string, unknown> = { ...playedDoc(), v: 12 }
    delete v12.donated
    const doc = upgradePlayerDoc(v12)
    expect(doc).toEqual(playedDoc())
    expect(doc.donated).toBe(0)
  })

  it('upgrades a version 13 doc: no thefts noted for Danilo yet', () => {
    const v13 = { ...playedDoc(), v: 13 }
    const steal: Record<string, unknown> = { ...v13.steal }
    delete steal.robbed
    const doc = upgradePlayerDoc({ ...v13, steal })
    expect(doc).toEqual(playedDoc())
    expect(doc.steal.robbed).toEqual([])
  })

  it('upgrades a version 14 doc: no gifts sent yet', () => {
    const v14: Record<string, unknown> = { ...playedDoc(), v: 14 }
    delete v14.gifts
    const doc = upgradePlayerDoc(v14)
    expect(doc).toEqual(playedDoc())
    expect(doc.gifts.sentToday).toEqual({ day: 0, count: 0 })
  })

  it('upgrades a version 17 doc: no ore left with Dona Cida', () => {
    const v17 = { ...playedDoc(), v: 17 }
    const forge = { orders: v17.forge.orders, delivered: [] }
    const doc = upgradePlayerDoc({ ...v17, forge })
    expect(doc).toEqual(playedDoc())
    expect(doc.forge.smelts).toEqual([])
  })

  it('upgrades a version 18 doc: the crafts go and pesca XP becomes Nível XP (#404)', () => {
    const v18 = { ...playedDoc(), v: 18, crafts: { pesca: { level: 4, xp: 350 }, cozinha: { level: 1, xp: 0 } } }
    const doc = upgradePlayerDoc(v18)
    expect(doc).not.toHaveProperty('crafts')
    // 350 pesca XP = 1,000 energy fished; (0.35 - 0.1) of rabanete's 1 XP per energy = 250 farm XP at Nível 1.
    expect(pescaConversionXp(350, 1)).toBeCloseTo(250)
    const total = totalXpToReach(doc.progress.level) + doc.progress.xp
    expect(total).toBeCloseTo(250)
    expect(doc.progress.level).toBeGreaterThan(1)
    expect(doc.energy.max).toBe(maxEnergyForLevel(doc.progress.level))
  })

  it('upgrades a version 18 doc with no pesca XP: nothing gained', () => {
    const v18 = { ...playedDoc(), v: 18, crafts: { pesca: { level: 1, xp: 0 }, cozinha: { level: 1, xp: 0 } } }
    expect(upgradePlayerDoc(v18)).toEqual(playedDoc())
  })

  it('upgrades a version 19 doc: an old letter keeps its place with nothing on its seal, none waits', () => {
    const old = { id: 'a', from: 'cedinho', receivedAt: 5, readAt: null }
    const v19: Record<string, unknown> = { ...playedDoc(), v: 19, mailbox: [old] }
    delete v19.pendingLetters
    const doc = upgradePlayerDoc(v19)
    expect(doc.mailbox).toEqual([{ ...old, kind: 'unlock', unlocks: [] }])
    expect(doc.pendingLetters).toEqual([])
  })

  it('upgrades a version 20 doc: stacks over 99 split and the slots past 20 go into the new Baú (#410)', () => {
    const v20: Record<string, unknown> = { ...playedDoc(), v: 20 }
    delete v20.chest
    const inventory = [
      { itemId: 'milho', quality: 0, qty: 250 },
      ...Array.from({ length: 19 }, (_, i) => ({ itemId: 'pedra', quality: i, qty: 1 })),
    ]
    const doc = upgradePlayerDoc({ ...v20, inventory })
    expect(doc.inventory.map((stack) => stack.qty).slice(0, 3)).toEqual([99, 99, 52])
    expect(doc.inventory).toHaveLength(21)
    expect(doc.chest).toHaveLength(2)
    const units = [...doc.inventory, ...doc.chest].reduce((sum, stack) => sum + stack.qty, 0)
    expect(units).toBe(250 + 19 + 1)
  })

  it('upgrades a version 20 doc whose Bolsa overflows a full Baú: the rest stays in the Bolsa, nothing lost', () => {
    const v20: Record<string, unknown> = { ...playedDoc(), v: 20 }
    delete v20.chest
    const inventory = Array.from({ length: 45 }, (_, i) => ({ itemId: 'lenha', quality: i, qty: 1 }))
    const doc = upgradePlayerDoc({ ...v20, inventory })
    expect(doc.chest).toHaveLength(20)
    expect(doc.inventory).toHaveLength(26)
  })

  it('upgrades a version 21 doc: the soil was never settled by the weather, so the first settle only starts counting (#302)', () => {
    const v21: Record<string, unknown> = { ...playedDoc(), v: 21 }
    delete v21.soilHour
    expect(upgradePlayerDoc(v21).soilHour).toBe(0)
  })

  it('upgrades a version 22 doc: no build is under way (#242)', () => {
    const v22: Record<string, unknown> = { ...playedDoc(), v: 22 }
    delete v22.builds
    expect(upgradePlayerDoc(v22).builds).toEqual([])
  })

  it('upgrades a version 23 doc: a done repair is level 1 (the fence is the doghouse now) and a working one is a job (#271)', () => {
    const v23: Record<string, unknown> = {
      ...playedDoc(),
      v: 23,
      repairs: {
        cerca: { status: 'done', doneAt: 5 },
        ponte: { status: 'working', finishesAt: 99 },
        poço: { status: 'done', doneAt: 1 },
      },
    }
    const doc = upgradePlayerDoc(v23)
    expect(doc.repairs).toEqual({ casinha: 1 })
    expect(doc.builds).toEqual([
      { id: 1, what: { repair: 'ponte', level: 1 }, place: null, startedAt: 99, readyAt: 99, helpers: [] },
    ])
  })

  it('upgrades a version 24 doc: no suggested neighbour picked yet (#337)', () => {
    const v24: Record<string, unknown> = { ...playedDoc(), v: 24 }
    delete v24.trail
    expect(upgradePlayerDoc(v24).trail).toEqual({ day: 0, ids: [] })
  })

  it('upgrades a version 25 doc: the miner is on the first floor (#183)', () => {
    const v25: Record<string, unknown> = { ...playedDoc(), v: 25, mine: { day: 3, hits: { '1:2': 1 } } }
    expect(upgradePlayerDoc(v25).mine).toEqual({ day: 3, hits: { '1:2': 1 }, floor: 1, deepest: 1 })
  })

  it('upgrades a version 34 doc: a theft visit under way owes nothing for what it already took (#646)', () => {
    const doc = playedDoc()
    const visit = { ownerId: 'bia', farm: 'Sítio da Bia', x: 1, y: 2, caught: false }
    const { sentToday, waiting } = doc.gifts
    const v34: Record<string, unknown> = {
      ...doc,
      v: 34,
      gifts: { sentToday, waiting },
      steal: { ...doc.steal, visit },
    }
    delete v34.reputationDay
    const upgraded = upgradePlayerDoc(v34)
    expect(upgraded.reputationDay).toBe(0)
    expect(upgraded.gifts.creditedToday).toEqual({ day: 0, ids: [] })
    expect(upgraded.steal.visit).toEqual({ ...visit, thefts: 0 })
  })

  it('upgrades a version 35 doc: an empty jar nobody was told about, the rested XP kept (#206)', () => {
    const doc = playedDoc()
    const progress = { level: 5, xp: 100, restedXp: 40, seenAt: NOW }
    expect(upgradePlayerDoc({ ...doc, v: 35, progress }).progress).toEqual({
      ...progress,
      jar: { hours: 0, told: false },
    })
  })

  it('upgrades a version 37 doc: rocks broken before leave no mark', () => {
    const v37: Record<string, unknown> = { ...playedDoc(), v: 37 }
    delete v37.rockMarks
    expect(upgradePlayerDoc(v37).rockMarks).toEqual([])
  })

  it('upgrades a version 44 doc: no horse yet (#888)', () => {
    const doc = playedDoc()
    const v44: Record<string, unknown> = { ...doc, v: 44 }
    delete v44.horses
    expect(upgradePlayerDoc(v44)).toEqual({ ...doc, horses: { owned: [], out: null } })
  })

  it('upgrades a version 46 doc: no good luck powder thrown nor received (#359)', () => {
    const doc = playedDoc()
    const v46: Record<string, unknown> = { ...doc, v: 46 }
    delete v46.luck
    expect(upgradePlayerDoc(v46)).toEqual({
      ...doc,
      luck: { thrown: {}, received: { day: 0, count: 0 }, whileAway: [] },
    })
  })

  it('upgrades a version 47 doc: no powder noted for Danilo yet', () => {
    const v47 = { ...playedDoc(), v: 47 }
    const luck: Record<string, unknown> = { ...v47.luck }
    delete luck.whileAway
    expect(upgradePlayerDoc({ ...v47, luck })).toEqual(playedDoc())
  })

  it('starts v40 farms with no werewolf encounter', () => {
    const doc = playedDoc()
    const v40: Record<string, unknown> = { ...doc, v: 40 }
    delete v40.werewolfSeen
    expect(upgradePlayerDoc(v40)).toEqual({ ...doc, werewolfSeen: null })
  })

  it('keeps the existing deadline without inventing a dish on v39 saves', () => {
    const doc = playedDoc()
    const v39: Record<string, unknown> = { ...doc, v: 39, satisfiedUntil: NOW }
    delete v39.lastMeal
    expect(upgradePlayerDoc(v39)).toEqual({ ...doc, satisfiedUntil: NOW, lastMeal: null })
  })

  it('upgrades a version 38 doc: an empty stall at the gate (#756)', () => {
    const doc = playedDoc()
    const v38: Record<string, unknown> = { ...doc, v: 38 }
    delete v38.stall
    expect(upgradePlayerDoc(v38)).toEqual({ ...doc, stall: emptyStall() })
  })

  it('upgrades a version 48 doc: the dish on the fire is the first of its queue, no step paid', () => {
    const doc: Record<string, unknown> = { ...playedDoc(), v: 48 }
    delete doc.cooking
    const stove = { product: 'moqueca', quality: 2, startedAt: 1, readyAt: 9 }
    expect(upgradePlayerDoc({ ...doc, stove })).toEqual({
      ...playedDoc(),
      cooking: { oven: { level: 0, dishes: [] }, stove: { level: 0, dishes: [stove] } },
    })
  })

  it('upgrades a version 49 doc: the milk in a press is the item of its batch (#955)', () => {
    const doc = playedDoc()
    const press = { id: 1_000_000, frame: 'prensa', map: 'farm', position: { x: 1, y: 2 } }
    const times = { tier: 2, startedAt: 1, readyAt: 9 }
    const withPlaced = (...placed: object[]) => ({ ...doc, layout: { ...doc.layout, placed } })
    const old = withPlaced({ ...press, press: { milk: 'leite-cabra', ...times } }, { ...press, press: null })
    expect(upgradePlayerDoc({ ...old, v: 49 })).toEqual(
      withPlaced({ ...press, batch: { itemId: 'leite-cabra', ...times } }, press),
    )
  })

  it('upgrades a version 36 doc: the Baú as it was, no step paid (#409)', () => {
    const doc = playedDoc()
    const v36: Record<string, unknown> = { ...doc, v: 36 }
    delete v36.chestLevel
    expect(upgradePlayerDoc(v36)).toEqual({ ...doc, chestLevel: 0 })
  })

  it('upgrades version 27 without resetting gifts sent today', () => {
    const doc = playedDoc()
    const sentToday = { day: 23, count: 3 }
    expect(upgradePlayerDoc({ ...doc, v: 27, gifts: { sentToday } })).toEqual({
      ...doc,
      gifts: { sentToday, waiting: [], creditedToday: { day: 0, ids: [] } },
    })
  })

  it('upgrades a version 26 doc: the mine letter not read yet, the deepest floor the one they are on (#184)', () => {
    const v26: Record<string, unknown> = { ...playedDoc(), v: 26, mine: { day: 3, hits: {}, floor: 4 } }
    delete v26.mineOpenedAt
    const doc = upgradePlayerDoc(v26)
    expect(doc.mineOpenedAt).toBeNull()
    expect(doc.mine).toEqual({ day: 3, hits: {}, floor: 4, deepest: 4 })
  })
})

it('keeps the donation history when adding the village announcement cursor', () => {
  const old: Record<string, unknown> = { ...newDoc(), v: 32, donated: 35000 }
  delete old.villageRestorationsSeen
  expect(upgradePlayerDoc(old)).toEqual({ ...newDoc(), donated: 35000 })
})

it('adds an empty personal Brejo ledger to a version 42 save', () => {
  const doc = newDoc()
  const { brejoGathered, ...before } = doc
  expect(brejoGathered).toEqual({})
  expect(upgradePlayerDoc({ ...before, v: 42 })).toEqual(doc)
})
