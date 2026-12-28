import { facingOfTileDelta, type Vec2 } from '@ff2/shared'
import { CART_RIDE_FEEL } from '../constants/mine'

/** Each floor has the same rail orientation, regardless of which floor the rider chose. */
export function cartFacing(leg: 'depart' | 'arrive') {
  return facingOfTileDelta(leg === 'depart' ? -1 : 1, 0, 'down')
}

/** Read this arc backwards to step from the seat onto the landing. */
export function cartHop(ground: Vec2, seat: Vec2, t: number) {
  return {
    x: ground.x + (seat.x - ground.x) * t,
    y: ground.y + (seat.y - ground.y) * t,
    lift: CART_RIDE_FEEL.seatLift * t + Math.sin(t * Math.PI) * CART_RIDE_FEEL.hopHeight,
    inside: t >= CART_RIDE_FEEL.rimCrossing,
  }
}

/** Never reveal the rider's legs through translucent planks at the dark end of the track. */
export function cartFade(t: number) {
  const { riderFadeStart, wallFadeStart } = CART_RIDE_FEEL
  return {
    tub: Math.min(1, (1 - t) / (1 - wallFadeStart)),
    rider: Math.max(0, Math.min(1, (wallFadeStart - t) / (wallFadeStart - riderFadeStart))),
  }
}
