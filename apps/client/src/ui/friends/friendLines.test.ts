import { describe, expect, it } from 'vitest'
import { friendLines, personKey } from './friendLines'

describe('friendLines', () => {
  it('puts requests to answer first, then friends, then requests sent, each under its heading', () => {
    const lines = friendLines({
      received: [{ name: 'Rosa' }],
      friends: [{ name: 'Tião', level: 4 }],
      sent: [{ name: 'Dora' }],
    })
    expect(lines.map((line) => [line.kind, 'name' in line ? line.name : line.text])).toEqual([
      ['heading', 'Pedidos'],
      ['received', 'Rosa'],
      ['heading', 'Amigos'],
      ['friend', 'Tião'],
      ['heading', 'Enviados'],
      ['sent', 'Dora'],
    ])
  })

  it('keeps a person on the same key when their request becomes a friendship, so the line can ride down', () => {
    const before = friendLines({ received: [{ name: 'Rosa' }], friends: [], sent: [] })
    const after = friendLines({ received: [], friends: [{ name: 'Rosa', level: 1 }], sent: [] })
    expect(before.find((line) => line.kind === 'received')?.key).toBe(personKey('Rosa'))
    expect(after.find((line) => line.kind === 'friend')?.key).toBe(personKey('Rosa'))
  })

  it('shows a hint when there is nobody', () => {
    expect(friendLines({ received: [], friends: [], sent: [] }).map((line) => line.kind)).toEqual(['empty'])
  })
})
