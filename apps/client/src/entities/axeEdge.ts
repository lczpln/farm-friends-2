import type { Facing } from '@ff2/shared'
import { CHARACTER_CYCLE } from '../constants/character'
import { AXE_CHIPS } from '../constants/wilds'
import type { DollPoint, Paperdoll } from './Paperdoll'

/** Where the edge of the axe is on the frame it bites (world px), for a doll that plays the chop cycle. */
export function axeEdgeOf(doll: Paperdoll, facing: Facing): DollPoint | undefined {
  return doll.pointOfCycle(CHARACTER_CYCLE.chop, facing, AXE_CHIPS.hitFrame, AXE_CHIPS.edge)
}
