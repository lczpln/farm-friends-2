import {
  lastMailRound,
  lettersCameAt,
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
 * Tells players who are away of their mail as it comes, at any hour (Lucas 2026-12-27): letters at the mail's rounds, a
 * friend's gift at once. It says all that waits, so the newest notification takes the place of the one before.
 */
export class MailPush implements AwayCheck {
  /** Only a round that comes while the server is up is told: a restart never tells one twice. */
  private checkedAt: EpochMs

  constructor(private readonly deps: MailPushDeps) {
    this.checkedAt = deps.now()
  }

  async check(): Promise<void> {
    const now = this.deps.now()
    const round = lastMailRound(now)
    const isNews = round > this.checkedAt
    this.checkedAt = now
    if (!isNews) return
    for (const doc of [...this.deps.store.allPlayers()]) if (lettersCameAt(doc, round)) await this.tell(doc)
  }

  async giftLeft(playerId: PlayerId): Promise<void> {
    const doc = this.deps.store.getPlayer(playerId)
    if (doc) await this.tell(doc)
  }

  private async tell(doc: PlayerDoc): Promise<void> {
    const words = mailWords(waitingMail(doc, this.deps.now()))
    if (words) await this.deps.push.tell(doc.id, PUSH_EVENT.mail, '', words)
  }
}
