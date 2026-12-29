import {
  REPUTATION_PERKS,
  REPUTATION_POINTS,
  reputationOf,
  STALL_PRICE_RATIO,
  stallRatioOf,
  THEFT,
  theftMsOf,
  goodShare,
  type EpochMs,
  type PlayerDoc,
} from '@ff2/shared'
import { REPUTATION_ICONS, REPUTATION_WORDS } from '../../constants/reputation'
import { percentText } from '../bag/perkPrice'
import { signed } from './reputationTrack'

/** The two sides of the reputation bar. */
export type ReputationSide = 'bad' | 'good'

/** What a side gives: how much, and the words the number runs into ("6%" "de desconto nas lojas"). */
export interface BonusLine {
  icon: string
  words: string
  amount: string
}

/** Something that moves the score, by how many points. */
export interface PointsLine {
  icon: string
  words: string
  points: string
}

export interface SideDetails {
  /** The player stands on this side: the amounts are what they have now, else the most the side can give. */
  mine: boolean
  bonuses: readonly BonusLine[]
  actions: readonly PointsLine[]
}

const PERCENT = 100
const SECOND_MS = 1000

/** The side the page opens on: the player's own, and Gente Boa from zero. */
export const sideOf = (score: number): ReputationSide => (score < 0 ? 'bad' : 'good')

/** A share without a sign: the words after it say discount or more. */
const shareText = (share: number) => percentText(share * PERCENT).replace('+', '')

/** "1,2 s": how much sooner than everyone's a theft is done. */
const soonerText = (ms: number) =>
  `${String(Math.round((THEFT.takeMs - ms) / (SECOND_MS / 10)) / 10).replace('.', ',')} s`

/** Tia Lurdinha's better price against what she pays everyone, as the shop's tag counts it. */
const saleGain = (ratio: number) => shareText(ratio / STALL_PRICE_RATIO - 1)

const bonus = (id: keyof typeof REPUTATION_WORDS.bonuses, amount: string): BonusLine => ({
  icon: REPUTATION_ICONS.bonuses[id],
  words: REPUTATION_WORDS.bonuses[id],
  amount,
})

const action = (id: keyof typeof REPUTATION_WORDS.actions): PointsLine => ({
  icon: REPUTATION_ICONS.actions[id],
  words: REPUTATION_WORDS.actions[id],
  points: signed(REPUTATION_POINTS[id]),
})

/** What each side of the bar gives and what moves the score towards it, straight from the rules. */
export function reputationDetails(doc: PlayerDoc, now: EpochMs): Record<ReputationSide, SideDetails> {
  const { shopDiscount, orderBonus, stallRatio, theftFastestMs } = REPUTATION_PERKS
  const score = reputationOf(doc, now)
  const bad = score < 0
  const good = score > 0
  const share = good ? goodShare(doc, now) : 1
  return {
    bad: {
      mine: bad,
      bonuses: [
        bonus('theft', soonerText(bad ? theftMsOf(doc, now) : theftFastestMs)),
        bonus('sale', saleGain(bad ? stallRatioOf(doc, now) : STALL_PRICE_RATIO + stallRatio)),
      ],
      actions: [action('theft'), action('forestFelled'), action('forestStumpPulled')],
    },
    good: {
      mine: good,
      bonuses: [bonus('shop', shareText(shopDiscount * share)), bonus('orders', shareText(orderBonus * share))],
      actions: [action('villageOrder'), action('buildHelp'), action('luck'), action('forestPlanted'), action('gift')],
    },
  }
}
