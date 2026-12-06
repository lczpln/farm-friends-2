import { describe, expect, it } from 'vitest'
import { createDocUpgrader, DocVersionError, type VersionedDoc } from './upgradeDoc'

interface SampleV3 extends VersionedDoc {
  coins: number
  name: string
  tags: string[]
}

const upgradeSample = createDocUpgrader<SampleV3>({
  kind: 'sample doc',
  currentVersion: 3,
  migrations: {
    1: ({ money, ...rest }) => ({ ...rest, coins: money }),
    2: (doc) => ({ ...doc, tags: [] }),
  },
})

describe('createDocUpgrader', () => {
  it('runs every step from an old version, in order', () => {
    expect(upgradeSample({ v: 1, money: 5, name: 'Zeca' })).toEqual({ v: 3, coins: 5, name: 'Zeca', tags: [] })
  })

  it('returns a current document unchanged', () => {
    const doc = { v: 3, coins: 1, name: 'Mané', tags: ['x'] }
    expect(upgradeSample(doc)).toEqual(doc)
  })

  it('refuses a document from a newer version', () => {
    expect(() => upgradeSample({ v: 4 })).toThrow(DocVersionError)
  })

  it('refuses values without a valid version', () => {
    expect(() => upgradeSample({ coins: 1 })).toThrow(DocVersionError)
    expect(() => upgradeSample({ v: 0 })).toThrow(DocVersionError)
    expect(() => upgradeSample('v1')).toThrow(DocVersionError)
    expect(() => upgradeSample(null)).toThrow(DocVersionError)
  })

  it('fails loudly when a step is missing', () => {
    const broken = createDocUpgrader({ kind: 'broken', currentVersion: 3, migrations: { 2: (doc) => doc } })
    expect(() => broken({ v: 1 })).toThrow(/no migration from version 1/)
  })
})
