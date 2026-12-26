import { isWildFrame, MINE_CART_PIECE, TRAIL_PIECE, PATH_TARGETS, VILLAGE_PIECE } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { ACTIONS_BY_TARGET } from './interaction'

const PIECE_TARGET = 'piece:'

describe('actions by target', () => {
  it('names every farm piece with an action among the path targets a move must keep reaching (#257)', () => {
    const pieces = Object.keys(ACTIONS_BY_TARGET)
      .filter((target) => target.startsWith(PIECE_TARGET))
      .map((target) => target.slice(PIECE_TARGET.length))
      // Wild things come and go: the path need not reach them.
      .filter((frame) => !isWildFrame(frame))
      // Village pieces never stand on a farm.
      .filter((frame) => !Object.values<string>(VILLAGE_PIECE).includes(frame))
      // Nor does the mine's cart (#184).
      .filter((frame) => frame !== MINE_CART_PIECE)
      // Nor the stall before a gate on the trail (#756).
      .filter((frame) => frame !== TRAIL_PIECE.stall)
    expect(pieces.length).toBeGreaterThan(0)
    for (const frame of pieces) expect(PATH_TARGETS).toContain(frame)
  })
})
