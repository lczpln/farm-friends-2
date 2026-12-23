import { REPAIRS, REPAIRS_SOON, type RepairId, type RepairsView } from '@ff2/shared'
import { REPAIR_NAME } from '../constants/carpentry'
import { REPAIR_TEXT } from '../constants/repairs'

/**
 * The tag over a tapped repair piece (#644, Lucas's option 2 "Carpintaria"): the piece's name and one short line.
 * Costs, times and what a level brings stay in Tio Cedinho's carpentry (#273).
 */
export interface RepairCard {
  name: string
  /** Under the name: who mends it and from which Nível, where to order it, "Em obras" or "Em breve"; null on a friend's farm. */
  line: string | null
  /** The Nível does not reach the next level yet: the line opens with the padlock. */
  locked: boolean
}

/** Who looks: the owner (their Nível), or a visitor, who reads the piece's name only. */
export type RepairReader = { owner: true; nivel: number } | { owner: false }

/**
 * The tag of a repair piece from the farm's repairs and `REPAIRS`, or null once the piece is fully mended with no
 * upgrade left: then nothing more is said and the piece offers no tag (the doghouse with its dog).
 */
export function repairCardOf(repair: RepairId, view: RepairsView, reader: RepairReader): RepairCard | null {
  const name = REPAIR_NAME[repair]
  const level = view.levels[repair] ?? 0
  const next = REPAIRS[repair][level]
  const soon = REPAIRS_SOON.has(repair)
  if (!next && !soon && view.working !== repair) return null
  if (!reader.owner) return { name, line: null, locked: false }
  if (soon) return { name, line: REPAIR_TEXT.soon, locked: false }
  if (view.working === repair || !next) return { name, line: REPAIR_TEXT.working, locked: false }
  const upgrade = level > 0
  if (reader.nivel < next.nivel) {
    const line = upgrade ? REPAIR_TEXT.upgradesAt(next.nivel) : REPAIR_TEXT.repairsAt(next.nivel)
    return { name, line, locked: true }
  }
  return { name, line: upgrade ? REPAIR_TEXT.upgradeHere : REPAIR_TEXT.repairHere, locked: false }
}
