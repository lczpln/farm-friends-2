import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { BUILD_ID } from '../constants/builds'
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../constants/time'
import { queueLetter, type UnlockId } from '../mail/letters'
import { BAITS, baitItemId } from '../fishing/catalogue'
import { BAR_ITEM_IDS } from '../items/bars'
import { lastMailRound } from '../mail/mailRound'
import { lettersCameAt, waitingMail } from '../mail/waitingMail'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc, type PlayerDoc, type WaitingGift } from '../player/PlayerDoc'
import { FORGE_CRAFTS } from '../village/forgeCraft'
import type { VillageNpcId } from '../village/villageNpcs'
import { mailWords, parcelPhrase } from './mailWords'

/** Epoch ms for a Brasília hour on 2026-12-12 (UTC-3); hours past 24 run into the next days. */
const brazilAt = (hour: number) => Date.UTC(2026, 11, 12, hour + 3)
const EVENING = brazilAt(20)
const MORNING = brazilAt(24 + 8)
const TODAY = Math.floor(brazilAt(0) / DAY_MS)

function away(): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 10, y: 10 },
    now: EVENING,
  })
  doc.progress.seenAt = EVENING
  return doc
}

function news(doc: PlayerDoc, from: VillageNpcId, ...unlocks: UnlockId[]) {
  for (const unlock of unlocks) queueLetter(doc, from, unlock, EVENING)
}
function order(doc: PlayerDoc, ...items: [string, number][]) {
  doc.fishing.orders.push(...items.map(([itemId, qty]) => ({ itemId, qty, day: TODAY })))
}
function gift(doc: PlayerDoc, fromName: string, sentAt = EVENING) {
  const waiting: WaitingGift = {
    id: `${fromName}-${doc.gifts.waiting.length}`,
    fromId: fromName,
    fromName,
    itemId: 'cenoura',
    quality: 1,
    qty: 3,
    sentAt,
    toldAt: null,
  }
  doc.gifts.waiting.push(waiting)
}
const said = (doc: PlayerDoc, now = MORNING) => {
  const words = mailWords(waitingMail(doc, now))
  return words && [words.title, words.body, words.icon]
}

describe('what the phone says of the mail', () => {
  it('names what was ordered, and only counts a long list', () => {
    const doc = away()
    order(doc, ['isca-boa', 5])
    expect(said(doc)).toEqual(['Carta da Ana', 'Sua encomenda chegou: 5 iscas boas.', 'ana-192.png'])
    order(doc, ['isca-viva', 2])
    expect(said(doc)![1]).toBe('Suas encomendas chegaram: 5 iscas boas e 2 iscas vivas.')
    order(doc, ['isca-boa', 1], ['isca-boa', 1])
    expect(said(doc)![1]).toBe('Suas 4 encomendas chegaram.')
  })

  it('puts a forged tool and the bars on one letter', () => {
    const doc = away()
    doc.forge.orders.push({ tool: 'enxada', tier: 1, day: TODAY })
    doc.forge.smelts.push({ itemId: 'barra-cobre', qty: 2, day: TODAY })
    expect(said(doc)).toEqual([
      'Carta da Dona Cida',
      'Suas encomendas chegaram: enxada de cobre e 2 barras de cobre.',
      'cida-192.png',
    ])
  })

  it('names what Dona Cida makes besides tools', () => {
    const doc = away()
    doc.forge.crafts.push(...FORGE_CRAFTS.map(({ itemId }) => ({ itemId, qty: 1, day: TODAY })))
    expect(said(doc)).toEqual(['Carta da Dona Cida', 'Sua encomenda chegou: lampião de cristal.', 'cida-192.png'])
  })

  it('has the plural of all that can be ordered', () => {
    const ordered = [...BAITS.filter((bait) => bait.price > 0).map(baitItemId), ...BAR_ITEM_IDS]
    expect(ordered.map((itemId) => parcelPhrase({ itemId, qty: 2, day: TODAY }))).toEqual([
      '2 minhocas',
      '2 massas de fubá',
      '2 iscas vivas',
      '2 iscas boas',
      '2 iscas de tucunaré',
      '2 barras de cobre',
      '2 barras de prata',
      '2 barras de ouro',
    ])
    expect(parcelPhrase({ itemId: 'ferramenta-vara-prata', qty: 1, day: TODAY })).toBe('vara de prata')
  })

  it.each<[VillageNpcId, UnlockId[], string, string]>([
    ['cida', ['mina', 'machado-2'], 'Carta da Dona Cida', 'Tenho notícia da mina lá no Morro. Vem ler!'],
    ['cida', ['machado-2'], 'Carta da Dona Cida', 'Aprendi a fazer machado de prata.'],
    ['cedinho', ['celeiro'], 'Carta do Tio Cedinho', 'Já dá pra mexer com o celeiro.'],
    ['cedinho', ['ponte'], 'Carta do Tio Cedinho', 'Lembrei da ponte. Já dou jeito nela!'],
    ['patricia', ['vacas'], 'Carta da Patricia', 'Atchim! Desculpa. Tenho vacas boas na banca, viu? Passa lá!'],
  ])('speaks as %s about %j', (from, unlocks, title, body) => {
    const doc = away()
    news(doc, from, ...unlocks)
    expect(said(doc)).toEqual([title, body, `${from}-192.png`])
  })

  it('tells several letters at once, by who wrote them', () => {
    const doc = away()
    doc.forge.orders.push({ tool: 'enxada', tier: 1, day: TODAY })
    news(doc, 'cida', 'machado-2')
    expect(said(doc)).toEqual(['Chegaram 2 cartas', 'As duas são da Dona Cida.', 'cida-192.png'])
    news(doc, 'cedinho', 'celeiro')
    order(doc, ['isca-boa', 5])
    expect(said(doc)).toEqual(['Chegaram 4 cartas', 'Da Ana, da Dona Cida e do Tio Cedinho.', 'carta-192.png'])
    gift(doc, 'Bia')
    expect(said(doc)).toEqual(['4 cartas e 1 presente', 'Da Ana, da Dona Cida e de mais 2.', 'carta-192.png'])
  })

  it('never says what is inside a gift', () => {
    const doc = away()
    gift(doc, 'Bia')
    expect(said(doc)).toEqual(['Presente de Bia', 'Tem um pacote no seu correio. O que será?', 'presente-192.png'])
    gift(doc, 'Bia')
    expect(said(doc)!.slice(0, 2)).toEqual(['2 presentes de Bia', 'Tem 2 pacotes no seu correio. O que será?'])
    gift(doc, 'Téo')
    expect(said(doc)!.slice(0, 2)).toEqual(['3 presentes no correio', 'De Bia e de Téo.'])
  })
})

describe('mail that came while away', () => {
  it('comes by itself on a farm with nobody on it, and leaves the farm’s doc alone', () => {
    const doc = away()
    news(doc, 'cedinho', 'celeiro')
    order(doc, ['isca-boa', 5])
    const before = cloneDoc(doc)
    expect(said(doc, brazilAt(23))).toBeNull()
    expect(said(doc, brazilAt(24))![0]).toBe('Carta do Tio Cedinho')
    expect(said(doc, brazilAt(24 + 5))![0]).toBe('Chegaram 2 cartas')
    expect(doc).toEqual(before)
  })

  it('has Patricia’s invitation the night the coop is done', () => {
    const doc = away()
    const times = { startedAt: EVENING, readyAt: EVENING + HOUR_MS, helped: 0 }
    doc.builds.push({ what: BUILD_ID.coop4, ...times } as unknown as PlayerDoc['builds'][number])
    expect(said(doc)![0]).toBe('Carta da Patricia')
  })

  it('leaves out what the player has seen or read', () => {
    const doc = away()
    const letter = { id: 'a', from: 'ana', kind: 'unlock', unlocks: [], readAt: null } as const
    doc.mailbox.push({ ...letter, unlocks: [], receivedAt: EVENING - MINUTE_MS })
    doc.mailbox.push({ ...letter, unlocks: [], receivedAt: EVENING + HOUR_MS, readAt: EVENING + HOUR_MS })
    gift(doc, 'Bia')
    doc.gifts.waiting[0]!.toldAt = EVENING
    expect(said(doc)).toBeNull()
  })

  it('is news only at the round that brings it', () => {
    const doc = away()
    news(doc, 'cedinho', 'celeiro')
    const [midnight, opening] = [brazilAt(24), brazilAt(24 + 5)]
    expect([midnight, opening].map((round) => lettersCameAt(doc, round))).toEqual([true, false])
    order(doc, ['isca-boa', 5])
    expect([midnight, opening, midnight + DAY_MS].map((round) => lettersCameAt(doc, round))).toEqual([
      true,
      true,
      false,
    ])
    // A letter for the mine is only queued once the farm wakes up: it is not announced before.
    const miner = away()
    miner.progress.level = 30
    expect(lettersCameAt(miner, midnight)).toBe(false)
  })
})

it('has its rounds at midnight and as the village opens', () => {
  const [midnight, opening] = [brazilAt(24), brazilAt(24 + 5)]
  expect([midnight, opening - 1, opening, midnight + DAY_MS - 1].map(lastMailRound)).toEqual([
    midnight,
    midnight,
    opening,
    opening,
  ])
})
