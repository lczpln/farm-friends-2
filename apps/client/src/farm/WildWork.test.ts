import { CollisionGrid, vec2, type Vec2, type WildSpot } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import type { Player } from '../entities/Player'
import { ACTION } from '../constants/interaction'
import { WEAK_AXE_FEEL, WILD_SWING, WILD_WALK_TRIES } from '../constants/wilds'
import { WildWork, type BlowResult } from './WildWork'

/** The farmer as far as WildWork drives it: which cycle plays. */
function fakePlayer() {
  const log: string[] = []
  const player = {
    position: vec2(5, 5),
    isWalkingPath: false,
    face: () => {},
    turnTo: (facing: string) => log.push(`turn ${facing}`),
    walkPath: (path: { x: number; y: number }[]) =>
      log.push(`walk ${path.at(-1)!.x.toFixed(2)},${path.at(-1)!.y.toFixed(2)}`),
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
    const work = new WildWork(
      player,
      () => new CollisionGrid(10, 10),
      () => blows.shift()!,
    )
    work.start({ spot, action: ACTION.chop, solid: false })
    for (let i = 0; i < 2; i++) {
      work.update(swing.impactMs)
      work.update(swing.durationMs - swing.impactMs)
    }
    expect(blows).toEqual([])
    expect(log).toEqual(['start cortar', 'start cortar', 'end'])
    expect(work.isBusy).toBe(false)
  })

  it('stops short when the axe was too weak, well before the swing would have played out', () => {
    const { player, log } = fakePlayer()
    const work = new WildWork(
      player,
      () => new CollisionGrid(10, 10),
      () => 'glanced',
    )
    work.start({ spot, action: ACTION.chop, solid: false })
    work.update(swing.impactMs)
    expect(work.isBusy).toBe(true)
    work.update(WEAK_AXE_FEEL.overMs)
    expect(swing.impactMs + WEAK_AXE_FEEL.overMs).toBeLessThan(swing.durationMs)
    expect(work.isBusy).toBe(false)
    expect(log).toEqual(['start cortar', 'end'])
  })

  it('pauses mid-swing into idle and resumes swinging once unpaused', () => {
    const { player, log } = fakePlayer()
    let landed = 0
    const work = new WildWork(
      player,
      () => new CollisionGrid(10, 10),
      () => {
        landed++
        return 'done'
      },
    )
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

  it('stands beside a rock rather than in front of it when asked, so the farmer never hides it', () => {
    const rock: WildSpot = { id: 2, frame: 'rocha_pequena', position: vec2(5, 5), u: 5, v: 5 }
    // In front of the rock (nearer the camera) and in reach: the plain rule swings from there.
    const front = vec2(5.5, 5.5)
    const plain = fakePlayer()
    Object.assign(plain.player.position, front)
    new WildWork(
      plain.player,
      () => new CollisionGrid(10, 10),
      () => 'done',
    ).start({
      spot: rock,
      action: ACTION.mine,
      solid: false,
    })
    expect(plain.log).toEqual([`start ${WILD_SWING[ACTION.mine].cycle}`])

    const beside = fakePlayer()
    Object.assign(beside.player.position, front)
    const work = new WildWork(
      beside.player,
      () => new CollisionGrid(10, 10),
      () => 'done',
      { standBeside: true },
    )
    work.start({ spot: rock, action: ACTION.mine, solid: false })
    const [walk] = beside.log
    const [u, v] = walk!.replace('walk ', '').split(',').map(Number) as [number, number]
    expect(u + v - (rock.position.x + rock.position.y)).toBeLessThanOrEqual(0.3)
  })

  it('goes to the place the axe meets the trunk from, even when already near, and strikes facing the trunk from there', () => {
    const { player, log } = fakePlayer()
    const stand = { at: vec2(4.7, 5.3), facing: 'right' as const }
    const far = { at: vec2(8, 8), facing: 'up' as const }
    const work = new WildWork(
      player,
      () => new CollisionGrid(10, 10),
      () => 'done',
      { standsFor: () => [far, stand] },
    )
    work.start({ spot, action: ACTION.chop, solid: true })
    expect(log).toEqual(['walk 4.70,5.30'])
    Object.assign(player.position, stand.at)
    work.update(swing.impactMs)
    expect(log.slice(1)).toEqual(['turn right', 'start cortar'])
  })

  it('takes another side when something stands on the nearest one, and the ring round the trunk when all are taken', () => {
    const near = { at: vec2(5.5, 4), facing: 'down-left' as const }
    const other = { at: vec2(5.5, 6.2), facing: 'up-right' as const }
    const sendWithBlocked = (...taken: Vec2[]) => {
      const collision = new CollisionGrid(10, 10)
      for (const { x, y } of taken) {
        collision.blockPolygon([
          vec2(x - 0.1, y - 0.1),
          vec2(x + 0.1, y - 0.1),
          vec2(x + 0.1, y + 0.1),
          vec2(x - 0.1, y + 0.1),
        ])
      }
      const { player, log } = fakePlayer()
      const work = new WildWork(
        player,
        () => collision,
        () => 'done',
        { standsFor: () => [near, other] },
      )
      work.start({ spot, action: ACTION.chop, solid: true })
      return log[0]
    }
    expect(sendWithBlocked()).toBe('walk 5.50,4.00')
    expect(sendWithBlocked(near.at)).toBe('walk 5.50,6.20')
    // Already a step off the trunk, he strikes from where he is.
    expect(sendWithBlocked(near.at, other.at)).toBe('start cortar')
  })

  it('never swings from out of reach: stopped short it walks again, then gives up', () => {
    const { player, log } = fakePlayer()
    const far: WildSpot = { ...spot, position: vec2(8, 5) }
    let landed = 0
    let gaveUp = 0
    const work = new WildWork(
      player,
      () => new CollisionGrid(10, 10),
      () => {
        landed++
        return 'again'
      },
      { gaveUp: () => gaveUp++ },
    )
    expect(work.start({ spot: far, action: ACTION.mine, solid: true })).toBe(true)
    // The walk ends where it began, as when something the path did not see stops the farmer.
    for (let i = 0; i < WILD_WALK_TRIES; i++) work.update(WILD_SWING[ACTION.mine].durationMs)
    expect(log).toHaveLength(WILD_WALK_TRIES)
    expect(log.every((entry) => entry.startsWith('walk'))).toBe(true)
    expect(landed).toBe(0)
    expect(gaveUp).toBe(1)
    expect(work.isBusy).toBe(false)
  })
})
