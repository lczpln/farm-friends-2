import type { Friend } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { FRIENDS_SHEET_ART, friendsListHeight } from '../../constants/entryArt'
import { fitText, friendLines, friendStops, personKey } from './friendLines'

const friend = (name: string, level = 1): Friend => ({
  name,
  level,
  farm: `Sítio de ${name}`,
  online: false,
  look: { body: 'homem', wearing: [] },
})

describe('friendLines', () => {
  it('puts requests to answer first, then friends, then requests sent, each under its heading', () => {
    const lines = friendLines({
      received: [{ name: 'Rosa' }],
      friends: [friend('Tião', 4)],
      sent: [{ name: 'Dora' }],
    })
    expect(lines.map((line) => [line.kind, 'name' in line ? line.name : line.text])).toEqual([
      ['heading', 'Pedidos'],
      ['received', 'Rosa'],
      ['heading', 'Amigos 1/30'],
      ['friend', 'Tião'],
      ['heading', 'Enviados'],
      ['sent', 'Dora'],
    ])
  })

  it('keeps a person on the same key when their request becomes a friendship, so the line can ride down', () => {
    const before = friendLines({ received: [{ name: 'Rosa' }], friends: [], sent: [] })
    const after = friendLines({ received: [], friends: [friend('Rosa')], sent: [] })
    expect(before.find((line) => line.kind === 'received')?.key).toBe(personKey('Rosa'))
    expect(after.find((line) => line.kind === 'friend')?.key).toBe(personKey('Rosa'))
  })

  it('shows a hint when there is nobody', () => {
    expect(friendLines({ received: [], friends: [], sent: [] }).map((line) => line.kind)).toEqual(['empty'])
  })
})

describe('fitText', () => {
  const widthOf = (text: string) => text.length * 6

  it('keeps a text that fits and cuts a longer one to fit, with dots', () => {
    expect(fitText('Sítio do Zé', 66, widthOf)).toBe('Sítio do Zé')
    expect(fitText('Fazenda Boa Esperança', 60, widthOf)).toBe('Fazenda...')
    expect(widthOf(fitText('Fazenda Boa Esperança', 60, widthOf))).toBeLessThanOrEqual(60)
  })

  it('never ends the cut text on a space', () => {
    expect(fitText('Sítio do Zé Grande', 54, widthOf)).toBe('Sítio...')
  })
})

describe('friendStops', () => {
  const title = { heading: true, height: 12 }
  const request = { heading: false, height: 18 }
  const row = { heading: false, height: 27 }

  it('leaves short lists still and stops when the last friend fits', () => {
    expect(friendStops([], 108)).toEqual([0])
    expect(friendStops([title, row, row, row], 108)).toEqual([0])
    expect(friendStops([title, row, row, row, row, row], 108)).toEqual([0, 27, 54])
  })

  it('keeps space for the current heading and skips the next heading as a separate stop', () => {
    expect(friendStops([title, request, request, title, row, row, row, title, request], 108)).toEqual([0, 18, 48, 75])
  })
})

describe('the list window', () => {
  it('holds at least three friends whole on the menu paper, and scrolls only when one more does not fit', () => {
    const { heading, friendLine } = FRIENDS_SHEET_ART
    const listOf = (count: number) => [
      { heading: true, height: heading },
      ...Array.from({ length: count }, () => ({ heading: false, height: friendLine })),
    ]
    const fit = Math.floor((friendsListHeight() - heading) / friendLine)
    expect(fit).toBeGreaterThanOrEqual(3)
    expect(friendStops(listOf(fit), friendsListHeight())).toEqual([0])
    expect(friendStops(listOf(fit + 1), friendsListHeight())).toEqual([0, friendLine])
  })
})
