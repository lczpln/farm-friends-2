import { createPlayerDoc, creditLuck, defaultStarterLook, LUCK } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { COUNT_LIMIT } from '../../constants/countDisc'
import { LUCK_TEXT } from '../../constants/luck'
import { luckCounts } from './luckCounts'

const NOW = Date.UTC(2026, 11, 29, 15)
const friend = () =>
  createPlayerDoc({
    id: 'leo',
    look: defaultStarterLook('homem'),
    farm: { name: 'Horta', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })

describe('the clover disc on a friend’s farm (#359)', () => {
  it('counts down what the friend may still throw, then checks it off and says why', () => {
    const doc = friend()
    expect(luckCounts(doc, 'bia', 0, NOW)).toMatchObject({
      says: LUCK.perFriendFarmDay,
      sheet: { footer: LUCK_TEXT.footer.rule },
    })
    creditLuck(doc, 'bia', NOW)
    expect(luckCounts(doc, 'bia', 1, NOW).says).toBe(LUCK.perFriendFarmDay - 1)
    for (let i = 1; i < LUCK.perFriendFarmDay; i++) creditLuck(doc, 'bia', NOW)
    const done = luckCounts(doc, 'bia', LUCK.perFriendFarmDay, NOW)
    expect(done).toMatchObject({ says: COUNT_LIMIT.done, sheet: { footer: LUCK_TEXT.footer.hereFull } })
    expect(done.sheet.rows.map((row) => row.limit)).toEqual([COUNT_LIMIT.done, null])
    // Another farm still takes three.
    expect(luckCounts(doc, 'ana', 0, NOW).says).toBe(LUCK.perFriendFarmDay)
  })

  it('says a farm that had all its luck today takes no more', () => {
    const full = luckCounts(friend(), 'bia', LUCK.perFarmDay, NOW)
    expect(full).toMatchObject({ says: COUNT_LIMIT.done, sheet: { footer: LUCK_TEXT.footer.farmFull } })
  })
})
