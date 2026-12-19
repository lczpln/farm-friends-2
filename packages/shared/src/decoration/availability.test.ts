import { describe, expect, it } from 'vitest'
import { DECORATION, isDecorationAtCarpentry } from './index'

function seasonalAt(now: number) {
  return DECORATION.filter((piece) => piece.season && isDecorationAtCarpentry(piece, now)).map((piece) => piece.id)
}

describe('Tio Cedinho’s seasonal stock (#280)', () => {
  it.each([
    ['2026-12-01', '2027-01-07', ['presepio', 'guirlanda', 'arvore-de-natal']],
    ['2027-06-01', '2027-08-01', ['bandeirinhas', 'fogueira', 'balao-de-enfeite']],
    ['2027-02-01', '2027-03-01', ['arco-de-serpentina']],
    ['2028-02-01', '2028-03-01', ['arco-de-serpentina']],
  ] as const)('opens on %s and closes on %s at Brasília midnight', (start, end, ids) => {
    const opens = Date.parse(start + 'T00:00:00-03:00')
    const closes = Date.parse(end + 'T00:00:00-03:00')
    expect(seasonalAt(opens - 1)).toEqual([])
    expect(seasonalAt(opens)).toEqual(ids)
    expect(seasonalAt(closes - 1)).toEqual(ids)
    expect(seasonalAt(closes)).toEqual([])
  })

  it('shows all 34 regular pieces year-round and never offers a fair piece', () => {
    for (let month = 0; month < 12; month++) {
      const stock = DECORATION.filter((piece) => isDecorationAtCarpentry(piece, Date.UTC(2027, month, 15)))
      expect(stock.filter((piece) => !piece.season)).toEqual(DECORATION.slice(0, 34))
    }
  })
})
