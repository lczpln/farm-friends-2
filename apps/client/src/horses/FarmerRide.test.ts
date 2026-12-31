import { CollisionGrid, HORSE_ID, HORSE_MSG, vec2 } from '@ff2/shared'
import { expect, it, vi } from 'vitest'
import { FarmerRide, type FarmerRideParts } from './FarmerRide'

const SIZE = 12
/** Water over the top of the map, with stepping stones through it that only feet may tread. */
const STONES = { x: 5, near: 6 } as const

function riverBank(): { banks: CollisionGrid; feet: CollisionGrid } {
  const banks = new CollisionGrid(SIZE, SIZE)
  banks.blockPolygon([vec2(0, 0), vec2(SIZE, 0), vec2(SIZE, STONES.near), vec2(0, STONES.near)])
  const feet = new CollisionGrid(SIZE, SIZE)
  feet.copyFrom(banks)
  feet.openColumn(STONES.x, 0, STONES.near)
  return { banks, feet }
}

it('gets off where only feet go on, leaves the horse there and then goes on with the walk', () => {
  const { banks, feet } = riverBank()
  const sent = vi.fn()
  const goOn = vi.fn()
  const breakOff = vi.fn(() => goOn)
  const player = {
    position: vec2(STONES.x + 0.5, STONES.near + 2),
    facing: 'up-right',
    riding: HORSE_ID.pony as string | undefined,
    isMoving: true,
    isMounting: false,
    stopPath: () => undefined,
    turnTo: () => undefined,
    getOff: () => {
      player.riding = undefined
      player.isMounting = true
    },
  }
  const room = { sessionId: 'eu', state: {}, connection: { isOpen: true }, onMessage: () => undefined, send: sent }
  const ride = new FarmerRide({
    room,
    rider: 'eu',
    player,
    walker: { ground: feet, breakOff },
    horses: { places: new Map() },
    ground: () => ({ grid: banks }),
    report: () => undefined,
  } as unknown as FarmerRideParts)

  // Still well before the stones: they ride on.
  ride.update()
  expect(player.riding).toBe(HORSE_ID.pony)

  player.position.y = STONES.near + 0.5
  ride.update()
  expect(sent).toHaveBeenCalledWith(HORSE_MSG.dismount, expect.anything())
  expect(player.riding).toBeUndefined()
  ride.update()
  expect(goOn).not.toHaveBeenCalled()
  player.isMounting = false
  ride.update()
  expect(goOn).toHaveBeenCalledTimes(1)
  expect(breakOff).toHaveBeenCalledTimes(1)
})
