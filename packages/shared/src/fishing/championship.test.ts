import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CHAMPIONSHIP, CHAMPIONSHIP_TROPHY } from '../constants/championship'
import { DAY_MS, HOUR_MS } from '../constants/time'
import { countOf } from '../inventory/inventory'
import { claimOrder } from '../mail/parcels'
import { queueChampionshipLetter } from '../mail/championshipLetter'
import { letterNews } from '../mail/letterNews'
import { areLettersDue, deliverLetters } from '../mail/letters'
import { lettersCameAt, waitingMail } from '../mail/waitingMail'
import { mailWords } from '../push/mailWords'
import { createPlayerDoc } from '../player/createPlayerDoc'
import {
  CHAMPIONSHIP_FISH,
  championshipEndsAt,
  emptyChampionshipDoc,
  mondayOf,
  mondayStart,
  readChampionship,
  recordChampionshipCatch,
  turnChampionship,
  type ChampionshipDoc,
} from './championship'

/** Monday 4 January 2027, 0h in Brasília. */
const MONDAY = Date.UTC(2027, 0, 4, 3)
const WEEK = 7 * DAY_MS
const createTestDoc = () =>
  createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 10, y: 10 },
    now: MONDAY - DAY_MS,
  })
const yes = () => true
const first = () => 0

function running(): ChampionshipDoc {
  const doc = emptyChampionshipDoc()
  turnChampionship(doc, MONDAY - DAY_MS, first, yes)
  turnChampionship(doc, MONDAY, first, yes)
  return doc
}
const land = (doc: ChampionshipDoc, playerId: string, cm: number, at = MONDAY + HOUR_MS, fishId = 'lambari') =>
  recordChampionshipCatch(doc, { playerId, name: playerId.toUpperCase() }, { fishId, cm }, at)

describe('the week', () => {
  it('turns on Monday at 0h in Brasília', () => {
    expect(mondayStart(mondayOf(MONDAY))).toBe(MONDAY)
    expect(mondayOf(MONDAY - 1)).toBe(mondayOf(MONDAY) - 7)
    expect(mondayOf(MONDAY + WEEK - 1)).toBe(mondayOf(MONDAY))
    expect(championshipEndsAt(MONDAY + 3 * DAY_MS)).toBe(MONDAY + WEEK)
  })

  it('begins the first championship on a Monday, and only once somebody has the bridge', () => {
    const doc = emptyChampionshipDoc()
    expect(turnChampionship(doc, MONDAY + DAY_MS, first, yes)).toBeNull()
    expect(turnChampionship(doc, MONDAY + 2 * DAY_MS, first, yes)).toBeNull()
    expect(turnChampionship(doc, MONDAY + WEEK, first, () => false)).toBeNull()
    expect(doc.current).toBeNull()
    expect(turnChampionship(doc, MONDAY + 2 * WEEK, first, yes)).toMatchObject({ fishId: 'lambari', last: null })
    expect(turnChampionship(doc, MONDAY + 2 * WEEK + DAY_MS, first, yes)).toBeNull()
  })

  it('draws any fish that can be caught today, the marsh ones too, never those of the boat', () => {
    const ids = CHAMPIONSHIP_FISH.map(({ id }) => id)
    expect(ids).not.toContain('arraia')
    expect(ids).not.toContain('pirarucu')
    expect(CHAMPIONSHIP_FISH.some(({ spots }) => Object.keys(spots).join() === 'brejo')).toBe(true)
    const doc = running()
    expect(turnChampionship(doc, MONDAY + WEEK, () => 0.9999, yes)!.fishId).toBe(ids.at(-1))
  })

  it('ends with no winner when nobody caught the fish, and the next one begins', () => {
    const doc = running()
    land(doc, 'bia', 40, MONDAY + HOUR_MS, 'pintado')
    expect(turnChampionship(doc, MONDAY + WEEK, first, yes)!.last).toEqual({
      fishId: 'lambari',
      winners: [],
      cm: null,
    })
  })

  it('gives the win to everybody tied for the biggest, and starts again from nothing', () => {
    const doc = running()
    land(doc, 'bia', 14.7)
    land(doc, 'caio', 12)
    land(doc, 'davi', 14.7)
    const { last } = turnChampionship(doc, MONDAY + WEEK, first, yes)!
    expect(last).toMatchObject({ cm: 14.7, winners: [{ playerId: 'bia' }, { playerId: 'davi' }] })
    expect(doc.current!.catches).toEqual({})
  })
})

describe('the first place', () => {
  it('is told as it is taken, never again while the same player holds it alone', () => {
    const doc = running()
    expect(land(doc, 'bia', 10)).toEqual({ fishId: 'lambari', cm: 10, tied: false, lost: [] })
    expect(land(doc, 'bia', 11)).toBeNull()
    expect(land(doc, 'caio', 10.9)).toBeNull()
    expect(land(doc, 'caio', 11.1)).toMatchObject({ tied: false, lost: ['bia'] })
    expect(land(doc, 'bia', 11.1)).toMatchObject({ tied: true, lost: [] })
    expect(land(doc, 'bia', 12)).toMatchObject({ tied: false, lost: ['caio'] })
  })

  it('counts each player by their biggest, and those tied share a place', () => {
    const doc = running()
    land(doc, 'bia', 12)
    land(doc, 'bia', 9)
    land(doc, 'caio', 14)
    land(doc, 'davi', 14, MONDAY + 2 * HOUR_MS)
    land(doc, 'eva', 8)
    const { look } = createTestDoc()
    const reply = readChampionship(doc, 'eva', MONDAY + DAY_MS, () => look)!
    expect(reply.rows.map(({ name, place, cm }) => [name, place, cm])).toEqual([
      ['CAIO', 1, 14],
      ['DAVI', 1, 14],
      ['BIA', 3, 12],
      ['EVA', 4, 8],
    ])
    expect(reply.pinned).toBeNull()
    expect(readChampionship(emptyChampionshipDoc(), 'bia', MONDAY, () => look)).toBeNull()
  })

  it('keeps the row of a reader below the list', () => {
    const doc = running()
    const last = CHAMPIONSHIP.shownRows + 1
    for (let place = 1; place <= last; place++) land(doc, `p${place}`, 100 - place)
    const { look } = createTestDoc()
    const reply = readChampionship(doc, `p${last}`, MONDAY + DAY_MS, () => look)!
    expect(reply.rows).toHaveLength(CHAMPIONSHIP.shownRows)
    expect(reply.pinned).toMatchObject({ place: last, own: true })
  })
})

describe("Ana's letter", () => {
  const monday = mondayOf(MONDAY)
  const result = (winners: string[]) => ({
    fishId: 'lambari',
    cm: winners.length ? 14.7 : null,
    winners: winners.map((playerId) => ({ playerId, name: playerId.toUpperCase() })),
  })

  it('comes with the round of that Monday, on the phone too', () => {
    const doc = createTestDoc()
    queueChampionshipLetter(doc, { monday, fishId: 'lambari', last: null })
    expect(areLettersDue(doc, MONDAY - 1)).toBe(false)
    expect(areLettersDue(doc, MONDAY)).toBe(true)
    expect(lettersCameAt(doc, MONDAY)).toBe(true)
    expect(mailWords(waitingMail(doc, MONDAY))).toMatchObject({
      title: 'Carta da Ana',
      body: expect.stringContaining('O dessa semana é lambari!'),
    })
    expect(deliverLetters(doc, MONDAY)).toHaveLength(1)
    expect(areLettersDue(doc, MONDAY)).toBe(false)
  })

  it('brings one trophy for each win, and they add up in the Bolsa', () => {
    const doc = createTestDoc()
    for (const week of [0, 7]) {
      queueChampionshipLetter(doc, { monday: monday + week, fishId: 'lambari', last: result([doc.id]) })
    }
    const letters = deliverLetters(doc, MONDAY + WEEK)
    expect(letters).toHaveLength(2)
    expect(letterNews(letters[0]!)).toContain('Seu lambari de 14,7 cm foi o maior!')
    for (const { id } of letters) claimOrder(doc, id, MONDAY + WEEK)
    expect(countOf(doc.inventory, CHAMPIONSHIP_TROPHY)).toBe(2)
    expect(doc.mailbox).toEqual([])
  })

  it('tells the others who won, who tied, or that nobody did', () => {
    const told = (winners: string[], id = 'eva') => {
      const doc = { ...createTestDoc(), id }
      queueChampionshipLetter(doc, { monday, fishId: 'traira', last: result(winners) })
      const [letter] = deliverLetters(doc, MONDAY)
      return { text: letterNews(letter!), won: !!letter!.attachments }
    }
    expect(told(['bia'])).toEqual({
      text: 'Quem ganhou foi BIA, com 14,7 cm. O dessa semana é traíra. A maior ganha um troféu!',
      won: false,
    })
    expect(told(['bia', 'caio']).text).toContain('BIA e CAIO empataram!')
    expect(told(['bia', 'caio', 'davi']).text).toContain('BIA e mais 2 empataram!')
    expect(told(['bia', 'eva'])).toMatchObject({ text: expect.stringContaining('empatou com o maior'), won: true })
    expect(told([]).text).toContain('Semana passada ninguém pegou lambari.')
  })

  it('never piles up for who is away, but keeps what brings a trophy', () => {
    const doc = createTestDoc()
    queueChampionshipLetter(doc, { monday, fishId: 'lambari', last: result([doc.id]) })
    queueChampionshipLetter(doc, { monday: monday + 7, fishId: 'lambari', last: null })
    queueChampionshipLetter(doc, { monday: monday + 14, fishId: 'traira', last: null })
    expect(deliverLetters(doc, MONDAY + 2 * WEEK).map(({ championship }) => championship!.fishId)).toEqual([
      'lambari',
      'traira',
    ])
    queueChampionshipLetter(doc, { monday: monday + 21, fishId: 'pacu', last: null })
    deliverLetters(doc, MONDAY + 3 * WEEK)
    expect(doc.mailbox.map(({ championship }) => championship!.fishId)).toEqual(['lambari', 'pacu'])
  })
})
