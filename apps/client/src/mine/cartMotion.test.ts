import { describe, expect, it } from 'vitest'
import { CART_RIDE_FEEL } from '../constants/mine'
import { cartFacing, cartFade, cartHop } from './cartMotion'

describe('the mine cart rider', () => {
  it('faces along the rails away from the platform on departure and towards it on arrival', () => {
    expect(cartFacing('depart')).toBe('up-left')
    expect(cartFacing('arrive')).toBe('down-right')
  })

  it('crosses the lip in mid-air and joins the rolling cart without a step in height', () => {
    const ground = { x: 11.6, y: 16 }
    const seat = { x: 11.6, y: 14.6 }
    const pose = (t: number) => cartHop(ground, seat, t)
    expect(pose(0)).toEqual({ ...ground, lift: 0, inside: false })
    expect(pose(0.49).inside).toBe(false)
    expect(pose(0.5).inside).toBe(true)
    expect(pose(0.5).lift).toBeGreaterThan(pose(1).lift)
    expect(pose(1)).toMatchObject({ ...seat, inside: true })
    expect(pose(1).lift).toBeCloseTo(CART_RIDE_FEEL.seatLift)
  })

  it('hides the rider behind solid boards even while the cart fades out', () => {
    expect(cartFade(0)).toEqual({ tub: 1, rider: 1 })
    expect(cartFade(1)).toEqual({ tub: 0, rider: 0 })
    for (let frame = 0; frame <= 100; frame++) {
      const { tub, rider } = cartFade(frame / 100)
      if (rider > 0) expect(tub).toBe(1)
    }
  })
})
