import { describe, expect, it } from 'vitest'
import type { PlayerDoc } from '@ff2/shared'
import { buyDeal, percentText, saleDeal } from './perkPrice'

const doc = (reputation: number) => ({ reputation, reputationDay: 0 }) as PlayerDoc

describe('reputation price tags (#646)', () => {
  it('shows a tag only when the price really changed', () => {
    expect(buyDeal(doc(30), 100, 0)).toMatchObject({ unit: 100, total: 97, perk: { percent: -3 } })
    expect(buyDeal(doc(-30), 100, 0)).toEqual({ kind: 'price', qty: 1, unit: 100 })
    const melon = { itemId: 'melancia', quality: 0, qty: 3 }
    expect(saleDeal(doc(100), melon, 0).perk).toBeUndefined()
    const sale = saleDeal(doc(-100), melon, 0)
    expect(sale.unit).toBe(saleDeal(doc(0), melon, 0).unit)
    expect(sale.total).toBeGreaterThan(sale.unit * 3)
    expect(percentText(sale.perk!.percent)).toBe('+30%')
  })

  it('takes the discount off the total, so cheap seeds get it too', () => {
    expect(buyDeal(doc(100), 2, 0)).toEqual({ kind: 'price', qty: 1, unit: 2, total: 2 })
    expect(buyDeal(doc(100), 2, 0, 10)).toMatchObject({ qty: 10, unit: 2, total: 18, perk: { percent: -10 } })
  })

  it('puts the sale bonus on the total of the quantity picked', () => {
    const radish = { itemId: 'rabanete', quality: 0, qty: 10 }
    expect(saleDeal(doc(-100), radish, 0)).toMatchObject({ qty: 10, unit: 1, total: 13, perk: {} })
    const one = saleDeal(doc(-100), radish, 0, 1)
    expect(one).toMatchObject({ qty: 1, unit: 1, total: 1 })
    expect(one.perk).toBeUndefined()
  })

  it('writes percentages the Brazilian way', () => {
    expect([-10, -0.44, 12.34].map(percentText)).toEqual(['-10%', '-0,4%', '+12,3%'])
  })
})
