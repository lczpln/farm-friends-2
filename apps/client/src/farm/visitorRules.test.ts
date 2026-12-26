import { SOIL_WATER, cropById, type PlotView } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { ACTION } from '../constants/interaction'
import { isLockedOnVisit, visitorPlotAction } from './visitorRules'

const rabanete = cropById('rabanete')!
const plot = (over: Partial<PlotView>): PlotView => ({
  tilled: true,
  water: SOIL_WATER.dry,
  cropId: '',
  stage: '',
  spare: false,
  ...over,
})

describe('what a visitor may do on a friend farm', () => {
  it("knocks, walks, fishes, takes, calls that off and goes home; everything else is the owner's", () => {
    for (const open of [ACTION.walk, ACTION.knock, ACTION.fish, ACTION.steal, ACTION.dropChore, ACTION.goHome])
      expect(isLockedOnVisit(open)).toBe(false)
    for (const owner of [
      ACTION.ship,
      ACTION.growGarden,
      ACTION.chest,
      ACTION.move,
      ACTION.crateBuy,
      ACTION.drawWater,
      ACTION.letters,
      ACTION.till,
    ]) {
      expect(isLockedOnVisit(owner)).toBe(true)
    }
    for (const wild of [ACTION.cut, ACTION.chop, ACTION.gather, ACTION.mine]) expect(isLockedOnVisit(wild)).toBe(true)
  })

  it("reads a plot's one bubble from the room view", () => {
    expect(visitorPlotAction(undefined)).toBe(ACTION.till)
    expect(visitorPlotAction(plot({ tilled: false }))).toBe(ACTION.till)
    expect(visitorPlotAction(plot({}))).toBe(ACTION.plant)
    const growing = { cropId: rabanete.id, stage: rabanete.stages[0]! }
    expect(visitorPlotAction(plot({ ...growing, water: SOIL_WATER.dry }))).toBe(ACTION.water)
    expect(visitorPlotAction(plot({ ...growing, water: SOIL_WATER.wet }))).toBeNull()
    expect(visitorPlotAction(plot({ cropId: rabanete.id, stage: rabanete.stages.at(-1)! }))).toBe(ACTION.harvest)
  })
})
