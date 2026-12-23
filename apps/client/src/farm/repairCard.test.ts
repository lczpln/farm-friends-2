import { REPAIR_ID, REPAIRS, type RepairsView } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { REPAIR_TEXT, REPAIR_UNLOCK_TEXT } from '../constants/repairs'
import { repairCardOf } from './repairCard'

const NONE: RepairsView = { levels: {}, working: null }

describe('repairCardOf', () => {
  it('shows the next level of the table, what it brings and the Tio line when the Nível reaches it', () => {
    const casinha = REPAIRS.casinha[0]!
    const card = repairCardOf(REPAIR_ID.casinha, NONE, { owner: true, nivel: casinha.nivel })
    expect(card).toEqual({
      name: 'Casinha do cachorro',
      cost: { reis: casinha.reis, wood: casinha.wood, stone: casinha.stone, hours: casinha.hours },
      greyed: false,
      line: `${REPAIR_UNLOCK_TEXT[casinha.unlocks]} ${REPAIR_TEXT.tio}`,
    })
  })

  it('greys the cost and names the Nível it waits for', () => {
    const estufa = REPAIRS.estufa[0]!
    const card = repairCardOf(REPAIR_ID.estufa, NONE, { owner: true, nivel: estufa.nivel - 1 })
    expect(card.greyed).toBe(true)
    expect(card.cost?.reis).toBe(estufa.reis)
    expect(card.line).toBe(`${REPAIR_UNLOCK_TEXT[estufa.unlocks]} ${REPAIR_TEXT.nivel(estufa.nivel)}`)
  })

  it('shows only the name and "Em breve" for a repair of the beta', () => {
    expect(repairCardOf(REPAIR_ID.monjolo, NONE, { owner: true, nivel: 99 })).toEqual({
      name: 'Monjolo',
      cost: null,
      greyed: false,
      line: REPAIR_TEXT.soon,
    })
  })

  it('offers the next upgrade of a repaired estufa, and nothing past the top', () => {
    const second = REPAIRS.estufa[1]!
    const upgrade = repairCardOf(REPAIR_ID.estufa, { levels: { estufa: 1 }, working: null }, { owner: true, nivel: 99 })
    expect(upgrade.cost?.reis).toBe(second.reis)
    const top = repairCardOf(REPAIR_ID.estufa, { levels: { estufa: 3 }, working: null }, { owner: true, nivel: 99 })
    expect(top).toMatchObject({ cost: null, line: REPAIR_TEXT.done })
  })

  it('says Tio is at it while its job runs', () => {
    const card = repairCardOf(REPAIR_ID.casinha, { levels: {}, working: REPAIR_ID.casinha }, { owner: true, nivel: 99 })
    expect(card).toMatchObject({ cost: null, line: REPAIR_TEXT.working })
  })

  it('shows a visitor the name only', () => {
    expect(repairCardOf(REPAIR_ID.casinha, NONE, { owner: false })).toEqual({
      name: 'Casinha do cachorro',
      cost: null,
      greyed: false,
      line: null,
    })
  })
})
