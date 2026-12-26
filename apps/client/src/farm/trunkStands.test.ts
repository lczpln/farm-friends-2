import { readFileSync } from 'node:fs'
import { tileToWorld, vec2, WILD_REACH_TILES, type Facing } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { CHARACTER_CYCLE } from '../constants/character'
import { AXE_CHIPS, CHOP_FACINGS, LOW_WOOD_BITE, TRUNK_BITE } from '../constants/wilds'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { cycleTag } from '../entities/characterLook'
import { trunkStands } from './trunkStands'

const FOOT = vec2(20, 20)
/** A small tree, a big one and one that leans off its foot. */
const TRUNKS = [
  { left: -6, right: 6 },
  { left: -12, right: 12 },
  { left: -1, right: 11 },
]
/** The drawn stump (`toco`) and how high it goes. */
const STUMP = { left: -11, right: 7 }
const STUMP_TOP_PX = 20
/** Seen from these sides nothing hides the axe: how deep its head is in the trunk can be read. */
const IN_SIGHT: readonly Facing[] = ['left', 'right', 'up-left', 'up-right']
/** From these he is behind the trunk, which is drawn over what goes into it. */
const BEHIND: readonly Facing[] = ['down-left', 'down-right']
const HEAD_PX = 16

const sheetOf = (body: string, layer: string): AsepriteSheet =>
  JSON.parse(
    readFileSync(new URL(`../../public/assets/atelier/personagens/${body}/${layer}.json`, import.meta.url), 'utf8'),
  )

describe.each(['homem', 'mulher'])('where the %s stands to chop', (body) => {
  const { meta } = sheetOf(body, 'corpo')
  const axe = sheetOf(body, 'mao-machado')
  /** The edge on the hit frame, px from the foot, as the exported sheet draws it. */
  const edgeOf = (facing: Facing) => {
    const tag = meta.frameTags.find(({ name }) => name === cycleTag(CHARACTER_CYCLE.chop, facing))!
    const point = meta.points!.find((p) => p.name === AXE_CHIPS.edge && p.frame === tag.from + AXE_CHIPS.hitFrame)!
    return vec2(point.x - meta.pivot!.x, point.y - meta.pivot!.y)
  }
  /** How far the drawn axe reaches to one side on the hit frame, px from the foot. */
  const tipOf = (facing: Facing, side: -1 | 1) => {
    const { x, w } = axe.frames[`${cycleTag(CHARACTER_CYCLE.chop, facing)} ${AXE_CHIPS.hitFrame}`]!.spriteSourceSize!
    return (side > 0 ? x + w : x) - axe.meta.pivot!.x
  }

  it.each(TRUNKS)('the head stops in the bark it meets first, on a trunk from $left to $right', (sides) => {
    const stands = trunkStands(FOOT, sides, TRUNK_BITE, edgeOf)
    for (const { at, facing } of stands.filter((stand) => IN_SIGHT.includes(stand.facing))) {
      const farmer = tileToWorld(at.x - FOOT.x, at.y - FOOT.y, vec2())
      const side = facing.endsWith('right') ? 1 : -1
      const tip = farmer.x + tipOf(facing, side)
      const depth = side > 0 ? tip - sides.left : sides.right - tip
      expect(depth, facing).toBeGreaterThan(0)
      expect(depth, facing).toBeLessThan((sides.right - sides.left) * 0.75)
    }
  })

  it.each(TRUNKS)('from behind a trunk from $left to $right, part of the head still shows beside it', (sides) => {
    const stands = trunkStands(FOOT, sides, TRUNK_BITE, edgeOf)
    for (const { at, facing } of stands.filter((stand) => BEHIND.includes(stand.facing))) {
      const farmer = tileToWorld(at.x - FOOT.x, at.y - FOOT.y, vec2())
      const side = facing.endsWith('right') ? 1 : -1
      const tip = farmer.x + tipOf(facing, side)
      const hidden = side > 0 ? tip - sides.left : sides.right - tip
      expect(hidden, facing).toBeGreaterThan(0)
      expect(hidden, facing).toBeLessThan(HEAD_PX * 0.7)
    }
  })

  it.each([
    { what: 'trunk', sides: TRUNKS[1]!, bite: TRUNK_BITE },
    { what: 'stump', sides: STUMP, bite: LOW_WOOD_BITE },
  ])('stands in reach of the server, the $what ahead, wherever there is a side to chop from', ({ sides, bite }) => {
    const stands = trunkStands(FOOT, sides, bite, edgeOf)
    expect(stands.map(({ facing }) => facing)).toEqual(CHOP_FACINGS)
    for (const { at, facing } of stands) {
      const edge = edgeOf(facing)
      const trunk = tileToWorld(FOOT.x - at.x, FOOT.y - at.y, vec2())
      expect(trunk.x * edge.x + trunk.y * (edge.y + bite.heightPx), facing).toBeGreaterThan(0)
      expect(Math.hypot(at.x - FOOT.x, at.y - FOOT.y), facing).toBeLessThan(WILD_REACH_TILES)
    }
  })

  it('strikes a stump on its top, not the air over it', () => {
    for (const { at, facing } of trunkStands(FOOT, STUMP, LOW_WOOD_BITE, edgeOf)) {
      const farmer = tileToWorld(at.x - FOOT.x, at.y - FOOT.y, vec2())
      const { x, y } = edgeOf(facing)
      expect(farmer.x + x, facing).toBeGreaterThan(STUMP.left)
      expect(farmer.x + x, facing).toBeLessThan(STUMP.right)
      expect(-(farmer.y + y), facing).toBeLessThan(STUMP_TOP_PX)
    }
  })
})
