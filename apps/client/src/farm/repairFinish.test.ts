import { describe, expect, it } from 'vitest'
import { REPAIR_FINISH_LINES, REPAIRS_SOON } from '@ff2/shared'
import { repairSealText, repairFinishLine } from './repairFinish'

describe('Tio Cedinho’s repair finishes', () => {
  it.each([
    ['estacao', 1, 'Estação pronta', 'barômetro'],
    ['estacao', 2, 'Estação ampliada', 'pluviômetro'],
    ['estacao', 3, 'Estação ampliada', 'higrômetro'],
    ['casinha', 1, 'Casinha consertada', 'chegou o cachorro'],
    ['forno', 1, 'Forno consertado', 'assa broa e doce de abóbora'],
    ['monjolo', 1, 'Monjolo consertado', 'transforma milho em fubá'],
    ['ponte', 1, 'Ponte consertada', 'o Rio da estrada'],
    ['estufa', 1, 'Estufa consertada', '9 canteiros'],
    ['estufa', 2, 'Estufa maior', '16 canteiros'],
    ['estufa', 3, 'Estufa maior', '25 canteiros'],
    ['bica', 1, 'Bica consertada', 'rega 2 fileiras'],
    ['bica', 2, 'Bica consertada', 'rega 4 fileiras'],
    ['bica', 3, 'Bica consertada', 'rega a horta toda'],
  ] as const)('names the unlock of %s level %i', (repair, level, title, detail) => {
    expect(repairSealText({ repair, level })).toBe(title + '\n' + detail)
  })
  it('keeps unsupported and unknown levels off the paper', () => {
    for (const repair of REPAIRS_SOON) expect(repairSealText({ repair, level: 1 })).toBeUndefined()
    expect(repairSealText({ repair: 'bica', level: 4 })).toBeUndefined()
  })
  it('varies his joke except when the greenhouse gets bigger', () => {
    const job = { repair: 'estufa', level: 1 } as const
    expect(repairFinishLine(job, () => 0)).toBe(REPAIR_FINISH_LINES[0])
    expect(repairFinishLine(job, () => 0.99)).toBe(REPAIR_FINISH_LINES[1])
    for (const level of [2, 3]) expect(repairFinishLine({ ...job, level })).toContain('Segredo de carpinteiro.')
  })
})
