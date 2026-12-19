import { describe, expect, it } from 'vitest'
import { cutToWidth, letterDate, letterPages, letterWords } from './letterText'

describe('letter words', () => {
  it('addresses the player as Tio does and joins the shop news', () => {
    const words = letterWords({ from: 'cedinho', unlocks: ['galinheiro', 'silo', 'celeiro'] }, 'Lu', 'mulher')
    expect(words.lines[0]).toBe('Ô, sobrinha!')
    expect(words.lines[1]).toBe('Já dá pra mexer com o galinheiro, o silo e o celeiro.')
    expect(words.signature).toBe('Tio Cedinho')
    const one = letterWords({ from: 'cedinho', unlocks: ['ponte'] }, 'Lu', 'homem')
    expect(one.lines[0]).toBe('Ô, sobrinho!')
    expect(one.lines[1]).toContain('Lembrei da ponte')
  })

  it('keeps the mine directions when Cida also has forge news', () => {
    const words = letterWords({ from: 'cida', unlocks: ['mina', 'regador-1', 'picareta-2'] }, 'Lu', 'mulher')
    expect(words.lines[0]).toBe('Oi, Lu!')
    expect(words.lines[1]).toContain('Leva a picareta. Aprendi a fazer regador de bronze e picareta de prata.')
    expect(words.signature).toBe('Dona Cida')
    expect(letterWords({ from: 'cida', unlocks: ['mina'] }, undefined, 'homem').lines.join(' ')).not.toContain('forja')
  })

  it('keeps each seal with its news across an unusually large delivery', () => {
    const pages = letterPages({
      id: '1',
      kind: 'unlock',
      from: 'cida',
      receivedAt: 1,
      readAt: null,
      unlocks: ['mina', 'regador-1', 'enxada-1', 'picareta-1'],
    })
    expect(pages.map((p) => p.unlocks)).toEqual([['mina'], ['regador-1', 'enxada-1'], ['picareta-1']])
  })

  it('cuts a long list line and dates a letter by the Brasília day', () => {
    expect(cutToWidth('Tenho novidade', 12, (line) => line.length)).toBe('Tenho nov...')
    // 2026-12-17 01:30 UTC is still the 16th in Brasília.
    expect(letterDate(Date.UTC(2026, 11, 17, 1, 30))).toBe('16/12')
  })
})
