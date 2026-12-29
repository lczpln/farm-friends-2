import { THEFT } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { COUNT_LIMIT } from '../../constants/countDisc'
import { THEFT_TEXT } from '../../constants/theft'
import { theftFooter, theftLimit, theftRows, type TheftCounts } from './theftCounts'

const visit: TheftCounts = { visiting: true, today: 1, here: 1, suffered: 1, ceiling: 5 }
const home: TheftCounts = { visiting: false, today: 0, here: 0, suffered: 1, ceiling: 5 }

describe('theftLimit', () => {
  it('blocks a visitor at any of the three limits', () => {
    expect(theftLimit(visit)).toBeNull()
    expect(theftLimit({ ...visit, today: THEFT.perThiefDay })).toBe(COUNT_LIMIT.blocked)
    expect(theftLimit({ ...visit, here: THEFT.perThiefFarmDay })).toBe(COUNT_LIMIT.blocked)
    expect(theftLimit({ ...visit, suffered: visit.ceiling })).toBe(COUNT_LIMIT.blocked)
  })

  it('says the own farm is safe once it lost all it may, and nothing about what its owner took elsewhere', () => {
    expect(theftLimit(home)).toBeNull()
    expect(theftLimit({ ...home, suffered: home.ceiling })).toBe(COUNT_LIMIT.safe)
    const spent = { ...home, today: THEFT.perThiefDay }
    expect(theftLimit(spent)).toBeNull()
    expect(theftRows(spent).map((line) => line.limit)).toEqual([null, COUNT_LIMIT.blocked])
  })
})

describe('theftFooter', () => {
  const text = THEFT_TEXT.footer

  it('says on a visit which limit ended it, the widest first', () => {
    const hereFull = { ...visit, here: THEFT.perThiefFarmDay }
    const farmFull = { ...hereFull, suffered: visit.ceiling }
    expect(theftFooter(visit)).toBe(text.startsOver)
    expect(theftFooter(hereFull)).toBe(text.hereFull)
    expect(theftFooter(farmFull)).toBe(text.farmFull)
    expect(theftFooter({ ...farmFull, today: THEFT.perThiefDay })).toBe(text.dayFull)
  })

  it('tells the owner first that the farm is protected', () => {
    const spent = { ...home, today: THEFT.perThiefDay }
    expect(theftFooter(home)).toBe(text.startsOver)
    expect(theftFooter(spent)).toBe(text.dayFull)
    expect(theftFooter({ ...spent, suffered: home.ceiling })).toBe(text.protected)
  })
})
