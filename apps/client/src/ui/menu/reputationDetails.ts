import {
  goodShare,
  malandroShare,
  REPUTATION_PERKS,
  REPUTATION_POINTS,
  STALL_PRICE_RATIO,
  stallRatioOf,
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
  /** What the most is called: the biggest share or the shortest time. */
  limit: string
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

/** "1,8 s", "3 s". */
const secondsText = (ms: number) => `${String(ms / SECOND_MS).replace('.', ',')} s`

/** A share without a sign: the words beside it already say discount or more. */
const shareText = (share: number) => percentText(share * PERCENT).replace('+', '')

/** Tia Lurdinha's better price against what she pays everyone, as the shop's tag counts it. */
const saleGain = (ratio: number) => shareText(ratio / STALL_PRICE_RATIO - 1)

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
    limit: id === 'theft' ? REPUTATION_WORDS.least : REPUTATION_WORDS.most,
    most,
  })
  return {
    bad: {
      share: malandroShare(doc, now),
      bonuses: [
        bonus('theft', secondsText(theftMsOf(doc, now)), secondsText(theftFastestMs)),
        bonus('sale', saleGain(stallRatioOf(doc, now)), saleGain(STALL_PRICE_RATIO + stallRatio)),
      ],
      actions: [action('forestFelled'), action('theft')],
    },
    good: {
      share: good,
      bonuses: [
        bonus('shop', shareText(shopDiscount * good), shareText(shopDiscount)),
        bonus('orders', shareText(orderBonus * good), shareText(orderBonus)),
      ],
      actions: [action('gift'), action('forestPlanted'), action('buildHelp'), action('villageOrder')],
    },
  }
}

/** The score before and after the next midnight ("+60 → +56"); empty at zero, where it stays. */
export function tonight(doc: PlayerDoc, now: EpochMs): string {
  const score = reputationOf(doc, now)
  if (score === 0) return ''
  const after = score - Math.sign(score) * dailyDrift(Math.abs(score))
  return REPUTATION_WORDS.tonight(signed(score), signed(after))
}
