import { REPAIRS } from '../constants/repairs'
import { energyAt, settleEnergy } from '../energy/energy'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { newestSeedReisPerEnergy } from '../progress/sideWork'
import { brazilDay } from '../time/brazilTime'

/**
 * Wilso's acupuncture (#880, Lucas 2026-12-28): once a day he sells a little energy at the clinic. The price follows
 * what that energy earns in the field, so it is worth the same at every Nível (docs/design/acupuntura.md).
 */
export const ACUPUNCTURE = {
  /** Forty minutes of rest awake: about six plantings. */
  energy: 20,
  /**
   * From the Nível the kitchen opens on, a belly of dishes gives far more than that, so a session does too, for the same
   * price (Lucas 2027-01-01). Before it energy is short, and this much for so little would be too strong.
   */
  withKitchen: { level: REPAIRS.casa[0]!.nivel, energy: 50 },
  /** Share of what the first `energy` earns planting the newest seed: about a common dish's price for the same energy (Lucas 2026-12-29). */
  priceShare: 0.25,
  /** Friendly prices: below each limit, to its step. */
  priceSteps: [
    [100, 5],
    [1_000, 10],
    [Infinity, 100],
  ],
} as const

export const ACUPUNCTURE_REFUSAL = {
  /** One session a Brasília day. */
  usedToday: 'used-today',
  /** Not all of it fits in the bar: nobody pays for energy that is lost. */
  energyFull: 'energy-full',
  noMoney: 'no-money',
} as const
export type AcupunctureRefusal = (typeof ACUPUNCTURE_REFUSAL)[keyof typeof ACUPUNCTURE_REFUSAL]

/** The energy of a session at a Nível. */
export function acupunctureEnergy(level: number): number {
  return level >= ACUPUNCTURE.withKitchen.level ? ACUPUNCTURE.withKitchen.energy : ACUPUNCTURE.energy
}

/** What a session costs at a Nível, in réis. */
export function acupuncturePrice(level: number): number {
  const price = newestSeedReisPerEnergy(level) * ACUPUNCTURE.energy * ACUPUNCTURE.priceShare
  const [, step] = ACUPUNCTURE.priceSteps.find(([limit]) => price < limit)!
  return Math.round(price / step) * step
}

/** Why Wilso would not take this farmer now; null when he would. */
export function acupunctureRefusal(doc: PlayerDoc, now: EpochMs): AcupunctureRefusal | null {
  if (doc.acupunctureDay === brazilDay(now)) return ACUPUNCTURE_REFUSAL.usedToday
  if (energyAt(doc.energy, now) + acupunctureEnergy(doc.progress.level) > doc.energy.max)
    return ACUPUNCTURE_REFUSAL.energyFull
  if (doc.wallet.reis < acupuncturePrice(doc.progress.level)) return ACUPUNCTURE_REFUSAL.noMoney
  return null
}

/** One session: the price, the energy and the day's turn in one step, or a refusal that leaves everything as it was. */
export function takeAcupuncture(doc: PlayerDoc, now: EpochMs): { charge: number } | { refusal: AcupunctureRefusal } {
  const refusal = acupunctureRefusal(doc, now)
  if (refusal) return { refusal }
  const charge = acupuncturePrice(doc.progress.level)
  doc.wallet.reis -= charge
  settleEnergy(doc.energy, now)
  doc.energy.current += acupunctureEnergy(doc.progress.level)
  doc.acupunctureDay = brazilDay(now)
  return { charge }
}
