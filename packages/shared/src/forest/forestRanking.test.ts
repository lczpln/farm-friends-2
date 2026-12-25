import { describe, expect, it } from 'vitest'
import {
  emptyForestRankingDoc,
  FOREST_RANKING,
  FOREST_TALLY,
  rankForest,
  readForestRanking,
  tallyForestTree,
  upgradeForestRankingDoc,
  type ForestRankingPlayer,
} from './forestRanking'

const look = { body: 'corpo-a', skin: 0, worn: {} } as unknown as ForestRankingPlayer['look']
const known = (id: string): ForestRankingPlayer => ({ farm: `sitio-${id}`, look })
const who = (id: string) => ({ playerId: id, name: `nome-${id}` })

describe('forest ranking', () => {
  it('starts again from zero after v1, whose totals mixed farm trees in, and keeps those aside', () => {
    const old = { a: { name: 'nome-a', planted: 3, felled: 2, plantedAt: 1, felledAt: 2 } }
    const doc = upgradeForestRankingDoc({ v: 1, players: old })
    expect(doc).toEqual({ v: 2, players: {}, mixedBefore: old })
    tallyForestTree(doc, who('a'), FOREST_TALLY.planted, 9)
    expect(upgradeForestRankingDoc(doc).players.a).toMatchObject({ planted: 1, felled: 0 })
  })

  it('lists only players with a tree of that tab', () => {
    const doc = emptyForestRankingDoc()
    tallyForestTree(doc, who('a'), FOREST_TALLY.planted, 1)
    tallyForestTree(doc, who('b'), FOREST_TALLY.felled, 2)
    const reply = readForestRanking(doc, 150, 'c', known)
    expect(reply.planted.rows.map((r) => r.name)).toEqual(['nome-a'])
    expect(reply.felled.rows.map((r) => r.name)).toEqual(['nome-b'])
    expect(reply.planted.pinned).toBeNull()
    expect(reply.standing).toBe(150)
  })

  it('orders by count, ties to whoever reached it first', () => {
    const doc = emptyForestRankingDoc()
    tallyForestTree(doc, who('late'), FOREST_TALLY.felled, 10)
    tallyForestTree(doc, who('early'), FOREST_TALLY.felled, 5)
    tallyForestTree(doc, who('most'), FOREST_TALLY.felled, 1)
    tallyForestTree(doc, who('most'), FOREST_TALLY.felled, 20)
    const tab = rankForest(doc, FOREST_TALLY.felled, 'early', known)
    expect(tab.rows.map((r) => [r.place, r.name, r.count, r.own])).toEqual([
      [1, 'nome-most', 2, false],
      [2, 'nome-early', 1, true],
      [3, 'nome-late', 1, false],
    ])
  })

  it('pins the reader when they are below the shown rows', () => {
    const doc = emptyForestRankingDoc()
    const many = FOREST_RANKING.shownRows + 5
    for (let i = 0; i < many; i++) tallyForestTree(doc, who(`p${String(i).padStart(2, '0')}`), FOREST_TALLY.planted, i)
    const reader = `p${many - 1}`
    const tab = rankForest(doc, FOREST_TALLY.planted, reader, known)
    expect(tab.rows).toHaveLength(FOREST_RANKING.shownRows)
    expect(tab.rows.some((r) => r.own)).toBe(false)
    expect(tab.pinned).toMatchObject({ place: many, name: `nome-${reader}`, own: true })
    expect(rankForest(doc, FOREST_TALLY.planted, 'p03', known).pinned).toBeNull()
  })

  it('leaves out a player the server no longer knows', () => {
    const doc = emptyForestRankingDoc()
    tallyForestTree(doc, who('gone'), FOREST_TALLY.planted, 1)
    tallyForestTree(doc, who('here'), FOREST_TALLY.planted, 2)
    const tab = rankForest(doc, FOREST_TALLY.planted, 'here', (id) => (id === 'gone' ? undefined : known(id)))
    expect(tab.rows.map((r) => [r.place, r.name])).toEqual([[1, 'nome-here']])
  })
})
