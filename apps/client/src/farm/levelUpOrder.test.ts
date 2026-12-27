import { FARM_COMMAND } from '@ff2/shared'
import { expect, it, vi } from 'vitest'
import type { GameFeedback } from '../state/GameFeedback'
import { FarmWorkFlow } from './FarmWorkFlow'
import { XpTally } from './XpTally'

vi.mock('phaser', () => ({ default: {} }))

const GAIN = { xp: 3, levelsGained: 1, level: 10 }

const harvest = (feedback: GameFeedback) => {
  const parts = { clearing: { answered: () => {} }, space: { cellOnScreen: () => ({ x: 0, y: 0 }) }, feedback }
  const flow = Object.assign(Object.create(FarmWorkFlow.prototype) as object, { parts }) as unknown as FarmWorkFlow
  const outcome = { harvest: { ...GAIN, quality: 0, restedXp: 0 } }
  flow.answered(
    { type: FARM_COMMAND.harvest, u: 1, v: 1 },
    outcome as unknown as Parameters<FarmWorkFlow['answered']>[1],
  )
}
const sideWork = (feedback: GameFeedback) => {
  const tally = new XpTally(feedback)
  tally.add(GAIN)
  tally.flush({ x: 0, y: 0 })
}

// With a sheet open the XP lands as it is told: told after it, the new Nível would show on the medal before its show.
it.each([
  ['a harvest', harvest, 'harvestJudged'],
  ['side work', sideWork, 'earned'],
])('tells the new Nível of %s before its XP', (_what, work, xpEvent) => {
  const told: string[] = []
  work({ emit: (name: string) => told.push(name) } as unknown as GameFeedback)
  expect(told).toEqual(['levelUp', xpEvent])
})
