import type { Letter } from '@ff2/shared'
import { describe, it, expect, vi } from 'vitest'
import type { FlyingIcons } from '../kit/FlyingIcons'
import { parcelFlights, flyParcel } from './parcelFlights'

const order: Letter = {
  from: 'ana',
  id: 'order',
  kind: 'order',
  receivedAt: 1,
  readAt: null,
  unlocks: [],
  attachments: ['bronze', 'silver', 'worm', 'paste', 'live', 'good', 'tuc'].map((itemId) => ({
    day: 0,
    itemId,
    qty: 3,
  })),
}
describe('order flights', () => {
  it('sends one icon for the selected stack, from the seal or the visible row', () => {
    const single = { ...order, attachments: order.attachments!.slice(3, 4) }
    expect(parcelFlights(single, 0)).toEqual([{ itemId: 'paste', source: 'seal' }])
    expect(parcelFlights(order, 1, 'good')).toEqual([{ itemId: 'good', source: 2 }])
  })
  it('launches the visible page first and sends each other outstanding type once from the envelope', () => {
    const partial = {
      ...order,
      attachments: order.attachments!.map((row, i) => (i === 0 ? { ...row, claimedAt: 2 } : row)),
    }
    expect(parcelFlights(partial, 0, 'bronze')).toEqual([])
    const plan = parcelFlights(partial, 1)
    expect(plan.map((f) => f.itemId)).toEqual(['paste', 'live', 'good', 'silver', 'worm', 'tuc'])
    expect(plan.map((f) => f.source)).toEqual([0, 1, 2, 'envelope', 'envelope', 'envelope'])
    const fly = vi.fn<FlyingIcons['fly']>()
    const landed = vi.fn()
    const bag = () => ({ x: 280, y: 610 })
    flyParcel({ fly } as unknown as FlyingIcons, plan, { x: 160, y: 320 }, { x: 76, y: 100 }, bag, landed)
    expect(fly).toHaveBeenCalledTimes(6)
    for (const [i, call] of fly.mock.calls.entries()) {
      expect(call[2]).toBe(bag)
      expect(call[3]).toBe(1)
      expect(call[5]!.delayMs).toBeGreaterThan(i === 0 ? -1 : fly.mock.calls[i - 1]![5]!.delayMs!)
      expect(landed).not.toHaveBeenCalled()
      call[4]!()
    }
    expect(landed).toHaveBeenCalledTimes(1)
  })
})
