import { describe, expect, it } from 'vitest'
import { cutToWidth, letterDate, letterWords } from './letterText'

describe('letter words', () => {
  it('greets the player, joins every unlock in one sentence and signs with the NPC name', () => {
    const words = letterWords({ from: 'cedinho', unlocks: ['galinheiro', 'silo', 'celeiro'] }, 'Lu')
    expect(words.lines[0]).toBe('Oi, Lu!')
    expect(words.lines[1]).toBe(
      'Tenho novidade: já dá pra construir o galinheiro, já dá pra construir o silo e já dá pra construir o celeiro.',
    )
    expect(words.signature).toBe('Tio Cedinho')
  })

  it('cuts a long list line and dates a letter by the Brasília day', () => {
    expect(cutToWidth('Tenho novidade', 12, (line) => line.length)).toBe('Tenho nov...')
    // 2026-12-17 01:30 UTC is still the 16th in Brasília.
    expect(letterDate(Date.UTC(2026, 11, 17, 1, 30))).toBe('16/12')
  })
})
