import { brazilDay, createPlayerDoc, defaultStarterLook, type PlayerDoc } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { REPUTATION_PAGE } from '../../constants/reputation'
import { reputationDetails, sideOf } from './reputationDetails'

const NOW = Date.UTC(2026, 11, 24, 15)

function player(reputation: number): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'ana',
    look: defaultStarterLook('mulher'),
    farm: { name: 'ana', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
  return Object.assign(doc, { reputation, reputationDay: brazilDay(NOW) })
}

const shown = (reputation: number) => {
  const { bad, good } = reputationDetails(player(reputation), NOW)
  const amounts = (side: typeof bad) => [side.mine, ...side.bonuses.map((line) => line.amount)]
  return { bad: amounts(bad), good: amounts(good) }
}

describe('what the reputation page shows', () => {
  it.each([
    // The player's own side: what they have now. The other one, and both at zero: the most it can give.
    [-100, [true, '2 s', '30%'], [false, '10%', '10%']],
    [-60, [true, '1,2 s', '18%'], [false, '10%', '10%']],
    [0, [false, '2 s', '30%'], [false, '10%', '10%']],
    [60, [false, '2 s', '30%'], [true, '6%', '6%']],
  ])('at %i', (score, bad, good) => {
    expect(shown(score)).toEqual({ bad, good })
  })

  it('opens on the player side, and on Gente Boa from zero', () => {
    expect([-1, 0, 1].map(sideOf)).toEqual(['bad', 'good', 'good'])
  })

  it('has room on the card for every action of a side', () => {
    const { bad, good } = reputationDetails(player(0), NOW)
    expect(Math.max(bad.actions.length, good.actions.length)).toBeLessThanOrEqual(REPUTATION_PAGE.action.rows)
  })
})
