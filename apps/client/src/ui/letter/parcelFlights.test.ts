import type { Letter } from '@ff2/shared'
import { describe, it, expect, vi } from 'vitest'
import type { FlyingIcons } from '../kit/FlyingIcons'
import { parcelFlights, flyParcel } from './parcelFlights'

const ROD = 'ferramenta-vara-bronze'
const SILVER_ROD = 'ferramenta-vara-prata'
const WORM = 'isca-minhoca'
const PASTE = 'isca-massa'
const LIVE = 'isca-viva'
const GOOD = 'isca-boa'
const TUCUNARE = 'isca-tucunare'

const order: Letter = {
  from: 'ana',
  id: 'order',
  kind: 'order',
  receivedAt: 1,
  readAt: null,
  unlocks: [],
  attachments: [ROD, SILVER_ROD, WORM, PASTE, LIVE, GOOD, TUCUNARE].map((itemId) => ({
    day: 0,
    itemId,
    qty: 3,
  })),
}
describe('order flights', () => {
  it('sends one icon for the selected stack, from the seal or the visible row', () => {
    const single = { ...order, attachments: order.attachments!.slice(3, 4) }
    expect(parcelFlights(single, 0)).toEqual([{ itemId: PASTE, icon: PASTE, source: 'seal' }])
    expect(parcelFlights(order, 1, GOOD)).toEqual([{ itemId: GOOD, icon: GOOD, source: 2 }])
  })
  it('flies a forged tool with the metal it was forged in', () => {
    const forged = { ...order, attachments: [{ itemId: 'enxada', qty: 1, day: 0, tier: 1 }] } satisfies Letter
    expect(parcelFlights(forged, 0)).toEqual([{ itemId: 'enxada', icon: 'ferramenta-enxada-bronze', source: 'seal' }])
  })
  it('launches the visible page first and sends each other outstanding type once from the envelope', () => {
    const partial = {
      ...order,
      attachments: order.attachments!.map((row, i) => (i === 0 ? { ...row, claimedAt: 2 } : row)),
    }
    expect(parcelFlights(partial, 0, ROD)).toEqual([])
    const plan = parcelFlights(partial, 1)
    expect(plan.map((f) => f.itemId)).toEqual([PASTE, LIVE, GOOD, SILVER_ROD, WORM, TUCUNARE])
    expect(plan.map((f) => f.source)).toEqual([0, 1, 2, 'envelope', 'envelope', 'envelope'])
    const fly = vi.fn<FlyingIcons['fly']>()
    const landed = vi.fn()
    const bag = () => ({ x: 280, y: 610 })
    flyParcel(
      { fly } as unknown as FlyingIcons,
      plan,
      { x: 160, y: 320 },
      { seal: { x: 76, y: 100 }, rowX: -100 },
      bag,
      landed,
    )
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
