import { CollisionGrid, vec2, type WildSpot } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import type { Player } from '../entities/Player'
import { ACTION } from '../constants/interaction'
import { WILD_SWING } from '../constants/wilds'
import { WildWork, type BlowResult } from './WildWork'

/** The farmer as far as WildWork drives it: which cycle plays. */
function fakePlayer() {
  const log: string[] = []
  const player = {
    position: vec2(5, 5),
    isWalkingPath: false,
    face: () => {},
    walkPath: () => {},
    stopPath: () => {},
    startWork: (cycle: string) => log.push(`start ${cycle}`),
    endWork: () => log.push('end'),
  }
  return { player: player as unknown as Player, log }
}

const spot: WildSpot = { id: 1, frame: 'mato', position: vec2(5.5, 5), u: 5, v: 5 }
const swing = WILD_SWING[ACTION.chop]

describe('WildWork', () => {
  it('swings again while the piece stands, then plays the last swing out and goes back to idle', () => {
    const { player, log } = fakePlayer()
    const blows: BlowResult[] = ['again', 'done']
    const work = new WildWork(player, new CollisionGrid(10, 10), () => blows.shift()!)
    work.start({ spot, action: ACTION.chop, solid: false })
    for (let i = 0; i < 2; i++) {
      work.update(swing.impactMs)
      work.update(swing.durationMs - swing.impactMs)
    }
    expect(blows).toEqual([])
    expect(log).toEqual(['start cortar', 'start cortar', 'end'])
    expect(work.isBusy).toBe(false)
  })

  it('pauses mid-swing into idle and resumes swinging once unpaused', () => {
    const { player, log } = fakePlayer()
    let landed = 0
    const work = new WildWork(player, new CollisionGrid(10, 10), () => {
      landed++
      return 'done'
    })
    work.start({ spot, action: ACTION.chop, solid: false })
    work.update(swing.impactMs - 10, false)
    work.update(swing.durationMs, true)
    expect(landed).toBe(0)
    expect(work.isBusy).toBe(true)
    expect(log).toEqual(['start cortar', 'end'])

    work.update(16, false)
    work.update(swing.impactMs, false)
    work.update(swing.durationMs - swing.impactMs, false)
    expect(landed).toBe(1)
    expect(work.isBusy).toBe(false)
    expect(log).toEqual(['start cortar', 'end', 'start cortar', 'end'])
  })
})
