import { describe, expect, it } from 'vitest'
import { RIDE_UP } from '../constants/horses'
import { stopOnTheWay } from './rideUp'

const target = { x: 10, y: 0 }
const anywhere = () => true

describe('where a rider gets off to do something on foot', () => {
  it('rides up to it but never stands the horse over it', () => {
    const stop = stopOnTheWay({ x: 0, y: 0 }, [{ x: 5, y: 0 }, target], target, anywhere)!
    expect(target.x - stop.x).toBeGreaterThanOrEqual(RIDE_UP.clearTiles)
    expect(target.x - stop.x).toBeLessThan(RIDE_UP.clearTiles + RIDE_UP.lookEvery * 2)
  })

  it('stops at the edge of ground where no horse is left', () => {
    const outside = ({ x }: { x: number }) => x < 6
    const stop = stopOnTheWay({ x: 0, y: 0 }, [target], target, outside)!
    expect(stop.x).toBeLessThan(6)
    expect(stop.x).toBeGreaterThan(5)
  })

  it('gets off at once when near already, or with no good place on the way', () => {
    expect(stopOnTheWay({ x: 8, y: 0 }, [target], target, anywhere)).toBeUndefined()
    expect(stopOnTheWay({ x: 0, y: 0 }, [target], target, () => false)).toBeUndefined()
    expect(stopOnTheWay({ x: 0, y: 0 }, [], target, anywhere)).toBeUndefined()
  })
})
