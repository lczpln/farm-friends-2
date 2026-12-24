import {
  goodShare,
  malandroShare,
  REPUTATION_PERKS,
  REPUTATION_POINTS,
  STALL_PRICE_RATIO,
  stallRatioOf,
  THEFT,
  theftMsOf,
  dailyDrift,
  reputationOf,
  type EpochMs,
  type PlayerDoc,
} from '@ff2/shared'
import { REPUTATION_ICONS, REPUTATION_WORDS } from '../../constants/reputation'
import { percentText } from '../bag/perkPrice'
import { signed } from './reputationTrack'

/** The two sides of the reputation bar. */
export type ReputationSide = 'bad' | 'good'

/** What a side gives: now, with a full bar, and how much of the way there the player is. */
export interface BonusLine {
  icon: string
  words: string
  now: string
  most: string
}

/** Something that moves the score, by how many points. */
export interface PointsLine {
  icon: string
  words: string
  points: string
}

export interface SideDetails {
  /** How full this side of the bar is, 0 to 1. */
  share: number
  bonuses: readonly BonusLine[]
  actions: readonly PointsLine[]
}

const PERCENT = 100
const SECOND_MS = 1000

/** "1,5 s". */
const secondsText = (ms: number) => `${(ms / SECOND_MS).toFixed(1).replace('.', ',')} s`

/** Tia Lurdinha's better price against what she pays everyone, as the shop's tag counts it. */
const saleGain = (ratio: number) => percentText((ratio / STALL_PRICE_RATIO - 1) * PERCENT)

const action = (id: keyof typeof REPUTATION_WORDS.actions): PointsLine => ({
  icon: REPUTATION_ICONS.actions[id],
  words: REPUTATION_WORDS.actions[id],
  points: signed(REPUTATION_POINTS[id]),
})

/** What each side of the bar gives this player and what moves the score towards it, straight from the rules. */
export function reputationDetails(doc: PlayerDoc, now: EpochMs): Record<ReputationSide, SideDetails> {
  const { shopDiscount, orderBonus, stallRatio, theftFastestMs } = REPUTATION_PERKS
  const good = goodShare(doc, now)
  const bonus = (id: keyof typeof REPUTATION_WORDS.bonuses, value: string, most: string): BonusLine => ({
    icon: REPUTATION_ICONS.bonuses[id],
    words: REPUTATION_WORDS.bonuses[id],
    now: value,
    most,
  })
  return {
    bad: {
      share: malandroShare(doc, now),
      bonuses: [
        bonus('theft', secondsText(theftMsOf(doc, now)), secondsText(Math.min(theftFastestMs, THEFT.takeMs))),
        bonus('sale', saleGain(stallRatioOf(doc, now)), saleGain(STALL_PRICE_RATIO + stallRatio)),
      ],
      actions: [action('forestFelled'), action('theft')],
    },
    good: {
      share: good,
      bonuses: [
        bonus('shop', percentText(-shopDiscount * good * PERCENT), percentText(-shopDiscount * PERCENT)),
        bonus('orders', percentText(orderBonus * good * PERCENT), percentText(orderBonus * PERCENT)),
      ],
      actions: [action('gift'), action('forestPlanted'), action('buildHelp'), action('villageOrder')],
    },
  }
}

/** What the next midnight does to the score: always towards zero. */
export function nightlyDrift(doc: PlayerDoc, now: EpochMs): string {
  const score = reputationOf(doc, now)
  return signed(-Math.sign(score) * dailyDrift(Math.abs(score)) || 0)
}
