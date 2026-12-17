import { brazilDay, createPlayerDoc, cropById, defaultStarterLook, THEFT, type PlotView } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { canTakeFrom, theftNoteLines } from './theftRules'

const NOW = Date.UTC(2026, 11, 17, 12)
const rabanete = cropById('rabanete')!
const ripe = rabanete.stages[rabanete.stages.length - 1]!

function visitor() {
  return createPlayerDoc({
    id: 'v',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
}

const room = (plot: Partial<PlotView>, robbable = true) => ({
  robbable,
  plots: new Map<string, PlotView>([
    ['2,3', { tilled: true, water: 0, cropId: rabanete.id, stage: ripe, spare: true, ...plot }],
  ]),
})

describe("the visitor's Pegar bubble (#191)", () => {
  it('shows on a ripe plot that can spare a unit, on a farm friends may take from', () => {
    expect(canTakeFrom(room({}), 2, 3, visitor(), NOW)).toBe(true)
    expect(canTakeFrom(room({}), 2, 4, visitor(), NOW)).toBe(false)
    expect(canTakeFrom(room({ stage: rabanete.stages[0]! }), 2, 3, visitor(), NOW)).toBe(false)
    expect(canTakeFrom(room({ spare: false }), 2, 3, visitor(), NOW)).toBe(false)
    expect(canTakeFrom(room({}, false), 2, 3, visitor(), NOW)).toBe(false)
  })

  it('hides once the visitor took as much as a day allows', () => {
    const doc = visitor()
    doc.steal.takenToday = { day: brazilDay(NOW), count: THEFT.perThiefDay }
    expect(canTakeFrom(room({}), 2, 3, doc, NOW)).toBe(false)
  })
})

describe("Danilo's thefts note (#191)", () => {
  it('says who took how many of what', () => {
    expect(
      theftNoteLines([
        { name: 'Rosa', itemId: 'tomate', qty: 1 },
        { name: 'Zé', itemId: 'feijao', qty: 2 },
        { name: 'Zé', itemId: 'rabanete', qty: 2 },
      ]),
    ).toEqual(['Rosa levou 1 tomate', 'Zé levou 2 feijões', 'Zé levou 2 rabanetes'])
  })
})
