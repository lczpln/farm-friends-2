import { MAX_WAITING_CHORES } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { ACTION } from '../constants/interaction'
import { ChoreList, type ChoreWork } from './ChoreList'

const rock = (pieceId: number): ChoreWork => ({ kind: 'wild', pieceId, action: ACTION.mine, stage: 'rock' })

/** The numbers on show, by the piece that wears each. */
function worn(list: ChoreList): Record<number, number> {
  return Object.fromEntries(
    list.numbers().map(({ chore, number }) => [chore.work.kind === 'plots' ? 0 : chore.work.pieceId, number]),
  )
}

describe('ChoreList', () => {
  it('shows no number on one thing alone: there is no order to tell', () => {
    const list = new ChoreList()
    list.add(rock(1))
    expect(worn(list)).toEqual({})
  })

  it('numbers from the next one he gets to, and counts down as he gets there', () => {
    const list = new ChoreList()
    const first = list.add(rock(1))!
    list.add(rock(2))
    list.add(rock(3))
    expect(worn(list)).toEqual({ 1: 1, 2: 2, 3: 3 })

    first.reached = true
    expect(worn(list)).toEqual({ 2: 1, 3: 2 })
    list.remove(first)
    expect(worn(list)).toEqual({ 2: 1, 3: 2 })
  })

  it('keeps the number of the last one left until he gets there', () => {
    const list = new ChoreList()
    const first = list.add(rock(1))!
    const last = list.add(rock(2))!
    list.remove(first)
    expect(worn(list)).toEqual({ 2: 1 })
    last.reached = true
    expect(worn(list)).toEqual({})
  })

  it('closes the gap when one in the middle is taken out', () => {
    const list = new ChoreList()
    list.add(rock(1))
    const middle = list.add(rock(2))!
    list.add(rock(3))
    list.remove(middle)
    expect(worn(list)).toEqual({ 1: 1, 3: 2 })
    expect(list.onPiece(2)).toBeUndefined()
  })

  it('holds as many numbers as fit, besides the thing he is at work on', () => {
    const list = new ChoreList()
    for (let i = 0; i < MAX_WAITING_CHORES; i++) expect(list.add(rock(i))).toBeDefined()
    expect(list.isFull).toBe(true)
    expect(list.add(rock(50))).toBeUndefined()

    list.current!.reached = true
    expect(list.add(rock(50))).toBeDefined()
    expect(list.numbers().map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(list.isFull).toBe(true)
  })
})
