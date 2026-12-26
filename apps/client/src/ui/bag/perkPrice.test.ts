import { describe, expect, it } from 'vitest'
import type { PlayerDoc } from '@ff2/shared'
import { buyDeal, percentText, saleDeal } from './perkPrice'

const doc = (reputation: number) => ({ reputation, reputationDay: 0 }) as PlayerDoc

describe('reputation price tags (#646)', () => {
  it('shows a tag only when the price really changed', () => {
    expect(buyDeal(doc(30), 100, 0)).toMatchObject({ unit: 100, total: 97, perk: { base: 100, percent: -3 } })
    expect(buyDeal(doc(-30), 100, 0)).toEqual({ kind: 'price', qty: 1, unit: 100 })
    const melon = { itemId: 'melancia', quality: 0, qty: 3 }
    expect(saleDeal(doc(100), melon, 0).perk).toBeUndefined()
    const sale = saleDeal(doc(-100), melon, 0)
    expect(sale.perk!.base).toBeLessThan(sale.unit)
    expect(percentText(sale.perk!.percent)).toBe('+30%')
  })

  it('takes the discount off the total, so cheap seeds get it too', () => {
    expect(buyDeal(doc(100), 2, 0)).toEqual({ kind: 'price', qty: 1, unit: 2 })
    expect(buyDeal(doc(100), 2, 0, 10)).toMatchObject({ qty: 10, unit: 2, total: 18, perk: { base: 20, percent: -10 } })
  })

  it('writes percentages the Brazilian way', () => {
    expect([-10, -0.44, 12.34].map(percentText)).toEqual(['-10%', '-0,4%', '+12,3%'])
  })
})
