import { REPAIR_ID, REPAIRS, type RepairsView } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { REPAIR_TEXT } from '../constants/repairs'
import { repairCardOf } from './repairCard'

const NONE: RepairsView = { levels: {}, working: null }
const owner = (nivel: number) => ({ owner: true, nivel }) as const

describe('repairCardOf (#644 tags)', () => {
  it('names the Nível Tio waits for, with the padlock, and never a cost', () => {
    const estufa = REPAIRS.estufa[0]!
    expect(repairCardOf(REPAIR_ID.estufa, NONE, owner(estufa.nivel - 1))).toEqual({
      name: 'Estufa',
      line: `Tio Cedinho conserta no nível ${estufa.nivel}.`,
      locked: true,
    })
  })

  it('keeps the same line without the padlock once the Nível reaches the repair', () => {
    const casinha = REPAIRS.casinha[0]!
    expect(repairCardOf(REPAIR_ID.casinha, NONE, owner(casinha.nivel))).toEqual({
      name: 'Casinha do cachorro',
      line: REPAIR_TEXT.repairsAt(casinha.nivel),
      locked: false,
    })
  })

  it('tells an upgrade from a repair, locked and ready, for every piece with upgrades', () => {
    for (const repair of [REPAIR_ID.estufa, REPAIR_ID.bica, REPAIR_ID.estacao]) {
      const levels = REPAIRS[repair]
      for (let level = 1; level < levels.length; level++) {
        const view = { levels: { [repair]: level }, working: null }
        const next = levels[level]!
        expect(repairCardOf(repair, view, owner(next.nivel - 1))).toMatchObject({
          line: REPAIR_TEXT.upgradesAt(next.nivel),
          locked: true,
        })
        expect(repairCardOf(repair, view, owner(next.nivel))).toMatchObject({
          line: REPAIR_TEXT.upgradesAt(next.nivel),
          locked: false,
        })
      }
    }
  })

  it('says "Em obras" while the job runs and "Em breve" for a repair of the beta', () => {
    const working = { levels: {}, working: REPAIR_ID.casinha }
    expect(repairCardOf(REPAIR_ID.casinha, working, owner(99))).toMatchObject({ line: REPAIR_TEXT.working })
    expect(repairCardOf(REPAIR_ID.monjolo, NONE, owner(99))).toEqual({
      name: 'Monjolo',
      line: REPAIR_TEXT.soon,
      locked: false,
    })
  })

  it('has no tag once a piece is fully mended, for the owner and for a visitor', () => {
    const done = { levels: { casinha: REPAIRS.casinha.length, estufa: REPAIRS.estufa.length }, working: null }
    expect(repairCardOf(REPAIR_ID.casinha, done, owner(99))).toBeNull()
    expect(repairCardOf(REPAIR_ID.estufa, done, owner(99))).toBeNull()
    expect(repairCardOf(REPAIR_ID.casinha, done, { owner: false })).toBeNull()
  })

  it('shows a visitor the name only', () => {
    expect(repairCardOf(REPAIR_ID.casinha, NONE, { owner: false })).toEqual({
      name: 'Casinha do cachorro',
      line: null,
      locked: false,
    })
  })
})
