import { describe, expect, it } from 'vitest'
import { letterNews, RARE_ID } from '@ff2/shared'
import { cutToWidth, letterDate, letterPages, letterWords, mailStamp, parcelLook } from './letterText'

describe('letter words', () => {
  it('distinguishes recipes for sale from tools Cida can make', () => {
    const mixed = letterWords({ from: 'cida', unlocks: ['picareta-2', 'receita-moedor'] }, 'Lu', 'mulher')
    expect(mixed.lines[1]).toBe('Aprendi a fazer picareta de prata. Já vendo a receita do moedor.')
    expect(letterNews({ from: 'cida', unlocks: ['receita-moedor', 'receita-prensa'] })).toBe(
      'Já vendo a receita do moedor e a receita da prensa.',
    )
  })

  it('joins animal offers in Patricia’s voice', () => {
    expect(letterWords({ from: 'patricia', unlocks: ['vacas', 'cabras'] }, 'Lu', 'mulher')).toEqual({
      lines: ['Atchim!', 'Desculpa. Tenho vacas e cabras boas na banca, viu? Passa lá!'],
      signature: 'Patricia',
    })
  })

  it('signs the first coop invitation as Patricia', () => {
    expect(letterWords({ from: 'patricia', unlocks: ['galinhas'] }, 'Lia', 'mulher')).toEqual({
      lines: ['Atchim!', 'Desculpa. Tenho galinhas boas na banca, viu? Passa lá!'],
      signature: 'Patricia',
    })
  })
  it('dates information at reading, gifts at opening and orders only on the final collection', () => {
    const readAt = Date.UTC(2026, 11, 18, 1)
    const claimedAt = Date.UTC(2026, 11, 19, 4)
    const receivedAt = Date.UTC(2026, 11, 16, 12)
    const letter = { id: 'letter', from: 'ana' as const, unlocks: [] as [], readAt, receivedAt }
    expect(mailStamp({ ...letter, kind: 'unlock', readAt: null })).toBeUndefined()
    expect(mailStamp({ ...letter, kind: 'unlock' })).toEqual({ short: 'Lida', full: 'Lida em 17/12' })
    const parcel = { ...letter, kind: 'order' as const, attachments: [{ itemId: 'isca-boa', qty: 2, day: 1 }] }
    expect(mailStamp(parcel)).toBeUndefined()
    expect(mailStamp({ ...parcel, claimedAt })).toEqual({ short: 'Retirado', full: 'Retirado em 19/12' })
    const gift = {
      kind: 'gift' as const,
      id: 'gift',
      readAt,
      receivedAt,
      fromName: 'Lia',
      fromId: 'lia',
      itemId: 'tomate',
      qty: 2,
      quality: 0 as const,
    }
    expect(mailStamp({ ...gift, readAt: null })).toBeUndefined()
    expect(mailStamp(gift)).toEqual({ short: 'Coletado', full: 'Coletado em 17/12' })
  })
  it('keeps the ordered item, quantity and sender on one envelope', () => {
    const letter = {
      id: 'ana-1-isca-boa',
      kind: 'order',
      from: 'ana',
      readAt: null,
      receivedAt: 1000,
      unlocks: [],
      attachments: [{ day: 1, itemId: 'isca-boa', qty: 2 }],
    } as const
    const pages = letterPages({ ...letter, attachments: [...letter.attachments], unlocks: [] })
    expect(pages).toHaveLength(1)
    expect(letterWords(pages[0]!, 'Lu', 'mulher')).toEqual({
      lines: ['Oi, Lu!', 'Sua encomenda chegou!\nIsca boa ×2'],
      signature: 'Ana',
    })
  })
  it('names a decoration made to order', () => {
    const lantern = { day: 1, itemId: RARE_ID.lantern, qty: 1 }
    expect(parcelLook(lantern)).toEqual({ icon: RARE_ID.lantern, name: 'Lampião de cristal', count: 1 })
    expect(letterWords({ from: 'cida', unlocks: [], attachments: [lantern] }, 'Lu', 'mulher').lines[1]).toBe(
      'Sua encomenda chegou!\nLampião de cristal ×1',
    )
  })
  it('names a forged tool by its tier, without a count, beside the bars', () => {
    const tool = { day: 1, itemId: 'regador', qty: 1, tier: 1 }
    expect(letterNews({ from: 'cida', unlocks: [], attachments: [tool] })).toBe('Regador de cobre')
    expect(parcelLook(tool)).toEqual({ icon: 'ferramenta-regador-bronze', name: 'Regador de cobre' })
    const words = letterWords(
      { from: 'cida', unlocks: [], attachments: [{ day: 1, itemId: 'barra-cobre', qty: 3 }] },
      'Lu',
      'mulher',
    )
    expect(words).toEqual({
      lines: ['Oi, Lu!', 'Sua encomenda chegou!\nBarra de cobre ×3'],
      signature: 'Dona Cida',
    })
  })
  it('counts orders independently of quantities and reports the remaining pickups', () => {
    const order = { day: 1, itemId: 'isca-boa', qty: 4 }
    const other = { day: 1, itemId: 'isca-viva', qty: 7 }
    const summary = (attachments: (typeof order & { claimedAt?: number })[]) =>
      letterNews({ from: 'ana', unlocks: [], attachments })
    expect(summary([order, other])).toBe('2 pedidos')
    expect(summary([{ ...order, claimedAt: 10 }, other])).toBe('1 pendente')
    expect(
      summary([
        { ...order, claimedAt: 10 },
        { ...other, claimedAt: 12 },
      ]),
    ).toBe('2 pedidos')
  })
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
    expect(words.lines[1]).toContain('Leva a picareta. Aprendi a fazer regador de cobre e picareta de prata.')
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
