import { REPAIRS, REPAIRS_SOON, type RepairId, type RepairsView } from '@ff2/shared'
import { REPAIR_NAME } from '../constants/carpentry'
import { REPAIR_TEXT, REPAIR_UNLOCK_TEXT } from '../constants/repairs'

/** A repair's next level as its paper shows it: réis, wood, stone and Tio's working hours. */
export interface RepairCost {
  reis: number
  wood: number
  stone: number
  copperBars?: number
  hours: number
}

/** What the paper over a tapped repair piece shows (#272): its name, then a cost and a line, or only a line. */
export interface RepairCard {
  name: string
  /** The next level's cost; none for "Em breve", a job running, a repair at its top level and a visitor. */
  cost: RepairCost | null
  /** The cost is out of the player's Nível: shown faint. */
  greyed: boolean
  /** The line under the cost (what the level brings, then Tio's or "Nível 13"; or "Em breve"); null on a friend's farm, where only the name shows. */
  line: string | null
}

/** Who looks: the owner (their Nível), or a visitor, who reads the piece's name only. */
export type RepairReader = { owner: true; nivel: number } | { owner: false }

/** The paper of a repair piece from the farm's repairs and `REPAIRS` (never a typed price). */
export function repairCardOf(repair: RepairId, view: RepairsView, reader: RepairReader): RepairCard {
  const name = REPAIR_NAME[repair]
  if (!reader.owner) return { name, cost: null, greyed: false, line: null }
  if (REPAIRS_SOON.has(repair)) return { name, cost: null, greyed: false, line: REPAIR_TEXT.soon }
  if (view.working === repair) return { name, cost: null, greyed: false, line: REPAIR_TEXT.working }
  const next = REPAIRS[repair][view.levels[repair] ?? 0]
  if (!next)
    return { name, cost: null, greyed: false, line: repair === 'estacao' ? REPAIR_TEXT.stationDone : REPAIR_TEXT.done }
  const cost = {
    reis: next.reis,
    wood: next.wood,
    stone: next.stone,
    ...(next.copperBars ? { copperBars: next.copperBars } : {}),
    hours: next.hours,
  }
  const brings = REPAIR_UNLOCK_TEXT[next.unlocks]
  const withBrings = (line: string) => (brings ? `${brings} ${line}` : line)
  if (reader.nivel < next.nivel) return { name, cost, greyed: true, line: withBrings(REPAIR_TEXT.nivel(next.nivel)) }
  return {
    name,
    cost,
    greyed: false,
    line: withBrings(repair === 'estacao' ? REPAIR_TEXT.stationUpgrade : REPAIR_TEXT.tio),
  }
}
