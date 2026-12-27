import {
  cameOvernight,
  isAlertHour,
  lastAlertMorning,
  mailWords,
  PUSH_EVENT,
  waitingMail,
  type EpochMs,
  type PlayerDoc,
  type PlayerId,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { AwayCheck } from './awayChecks'
import type { PlayerPush } from './PushService'

export interface MailPushDeps {
  store: Pick<GameStore, 'getPlayer' | 'allPlayers'>
  push: PlayerPush
  now: () => EpochMs
}

/**
 * Tells players who are away of their mail (Lucas 2026-12-27): once each morning what came by night, letters, orders
 * and late gifts together, and a friend's gift by day as it comes. It says all that waits, so the newest notification
 * takes the place of the one before.
 */
export class MailPush implements AwayCheck {
  /** Only a morning that comes while the server is up is told: a restart never tells one twice. */
  private checkedAt: EpochMs

  constructor(private readonly deps: MailPushDeps) {
    this.checkedAt = deps.now()
  }

  async check(): Promise<void> {
    const now = this.deps.now()
    const morning = lastAlertMorning(now)
    const isNews = morning > this.checkedAt
    this.checkedAt = now
    if (!isNews) return
    for (const doc of [...this.deps.store.allPlayers()]) if (cameOvernight(doc, morning)) await this.tell(doc)
  }

  async giftLeft(playerId: PlayerId): Promise<void> {
    const doc = this.deps.store.getPlayer(playerId)
    if (doc && isAlertHour(this.deps.now())) await this.tell(doc)
  }

  private async tell(doc: PlayerDoc): Promise<void> {
    const words = mailWords(waitingMail(doc, this.deps.now()))
    if (words) await this.deps.push.tell(doc.id, PUSH_EVENT.mail, '', words)
  }
}
