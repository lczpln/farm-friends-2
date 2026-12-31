import { BREJO_DECK, isBrejoDeck } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { LIGHT_MAP_DEPTH } from '../../constants/lighting'
import { FARMER_BODY_HEIGHT_PX, FARMER_BODY_WIDTH_PX } from '../../constants/render'
import { depthOfFoot } from '../depth'
import { cell, deckRise } from './land'
import { marshEyeSpots } from './MarshEyes'

/** Half the drawing `brejo-olhos` (15 x 6 px). */
const HALF_EYES = { width: 8, height: 3 }
/** The places on a board a farmer is tried at, from its middle to its edges. */
const ON_A_BOARD = [-0.5, -0.25, 0, 0.25, 0.5]

describe("the eyes in the Brejo's water", () => {
  it('are lit by the night, under the light map', () => {
    for (const { y } of marshEyeSpots()) expect(depthOfFoot(y)).toBeLessThan(LIGHT_MAP_DEPTH)
  })

  it('look out where no farmer on the boards can stand in front of them, as their glow would shine through', () => {
    const feet = BREJO_DECK.flatMap((row, v) =>
      [...row].flatMap((_, u) =>
        isBrejoDeck(u, v) ? ON_A_BOARD.flatMap((du) => ON_A_BOARD.map((dv) => cell(u + du, v + dv))) : [],
      ),
    )
    const hidden = marshEyeSpots().filter((eyes) =>
      feet.some((foot) => {
        const bottom = foot.y - deckRise
        return (
          Math.abs(foot.x - eyes.x) < FARMER_BODY_WIDTH_PX / 2 + HALF_EYES.width &&
          eyes.y - HALF_EYES.height < bottom &&
          eyes.y + HALF_EYES.height > bottom - FARMER_BODY_HEIGHT_PX
        )
      }),
    )
    expect(hidden).toEqual([])
  })
})
