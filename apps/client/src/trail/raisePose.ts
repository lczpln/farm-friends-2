import { GATE_RAISING } from '../constants/trail'

export interface RaisePose {
  scaleX: number
  scaleY: number
  /** How high off the ground, 0 to 1. */
  lift: number
}

const between = (from: number, to: number, share: number): number => from + (to - from) * share
const easeOut = (share: number): number => 1 - (1 - share) ** 3

/** How a piece raised on the trail looks at a share of its time: it stretches up, hops, lands squashed and settles. */
export function raisePose(share: number): RaisePose {
  const { from, over, squash, topAt, landAt } = GATE_RAISING.stretch
  if (share < topAt) {
    const up = easeOut(share / topAt)
    const scaleY = between(from, over, up)
    return { scaleX: between(over, 1 / over, up), scaleY, lift: up }
  }
  if (share < landAt) {
    const down = (share - topAt) / (landAt - topAt)
    const scaleY = between(over, squash, down ** 2)
    return { scaleX: 1 / scaleY, scaleY, lift: 1 - down ** 2 }
  }
  const settled = easeOut((share - landAt) / (1 - landAt))
  const scaleY = between(squash, 1, settled)
  return { scaleX: 1 / scaleY, scaleY, lift: 0 }
}
