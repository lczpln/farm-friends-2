import { LUCK, LUCK_REFUSAL, luckOutlook, luckThrownToday, type EpochMs, type PlayerDoc } from '@ff2/shared'
import { COUNT_LIMIT, type CountLimit } from '../../constants/countDisc'
import { LUCK_TEXT } from '../../constants/luck'
import type { CountRow, CountSheet } from '../hud/CountPanel'

/** The day's good luck powder on the friend's farm on screen (#359). */
export interface LuckCounts {
  /** How many the visitor threw here today, as the thief's disc counts, or that there is none left to give. */
  says: number | CountLimit
  sheet: CountSheet
}

const row = (label: string, used: number, most: number): CountRow => ({
  label,
  used,
  most,
  limit: used >= most ? COUNT_LIMIT.done : null,
})

/** What the disc and its panel say on `ownerId`'s farm, whose plants took `received` powders today. */
export function luckCounts(friend: PlayerDoc, ownerId: string, received: number, now: EpochMs): LuckCounts {
  const thrown = luckThrownToday(friend, ownerId, now)
  const { block } = luckOutlook(ownerId, received, friend, now)
  const { footer, yourHere, everyoneHere } = LUCK_TEXT
  const why = { [LUCK_REFUSAL.friendLimit]: footer.hereFull, [LUCK_REFUSAL.farmLimit]: footer.farmFull }
  return {
    says: block ? COUNT_LIMIT.done : thrown,
    sheet: {
      rows: [row(yourHere, thrown, LUCK.perFriendFarmDay), row(everyoneHere, received, LUCK.perFarmDay)],
      footer: block ? why[block] : footer.rule,
    },
  }
}
