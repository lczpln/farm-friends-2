import { NAME_BODY } from '../constants/nameTags'

/** A rectangle in world px. */
export interface Box {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

/** Someone on the map as the names see them: where they stand (world px) and how high the top of their head is. */
export interface NameBody {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly head: number
  readonly moving: boolean
  /**
   * Where a name would read as theirs: over the head or under the feet for a player, only over the head for a
   * villager (their paper tag hangs there), never for the local player, who knows their own.
   */
  readonly named: 'around' | 'overhead' | 'never'
}

export const touches = (a: Box, b: Box): boolean =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

const around = (body: NameBody, halfWidth: number, height: number): Box => {
  const top = body.y - body.head
  return { left: body.x - halfWidth, right: body.x + halfWidth, top, bottom: top + height }
}

/** The head and shoulders: no name ever covers them. */
export const faceOf = (body: NameBody): Box => around(body, NAME_BODY.halfWidth, NAME_BODY.face)

/** What a string never crosses. */
export const eyesOf = (body: NameBody): Box => around(body, NAME_BODY.eyes.halfWidth, NAME_BODY.eyes.height)

/** The whole person: what a name under somebody's feet keeps off. */
export const wholeBodyOf = (body: NameBody): Box => around(body, NAME_BODY.bodyHalfWidth, body.head)

const isOn = (body: NameBody, x: number, y: number, pad: number): boolean =>
  Math.abs(x - body.x) <= NAME_BODY.halfWidth + pad && y <= body.y + pad && y >= body.y - body.head - pad

/** Who a tap (world px) is on: the one in front of those under it, else whoever it only just missed. */
export function tappedAmong<Body extends NameBody>(bodies: readonly Body[], x: number, y: number): Body | undefined {
  const frontFirst = [...bodies].sort((a, b) => b.y - a.y)
  return frontFirst.find((body) => isOn(body, x, y, 0)) ?? frontFirst.find((body) => isOn(body, x, y, NAME_BODY.tapPad))
}
