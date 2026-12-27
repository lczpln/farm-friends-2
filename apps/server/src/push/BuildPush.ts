import { buildReadyWords, PUSH_EVENT, type Build, type EpochMs, type PlayerId } from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { AwayCheck } from './awayChecks'
import type { PlayerPush } from './PushService'

export interface BuildPushDeps {
  store: Pick<GameStore, 'allPlayers'>
  push: PlayerPush
  now: () => EpochMs
}

/**
 * Tells players who are away that Tio Cedinho finished a job, at once and at any hour (Lucas 2026-12-27). The farm's
 * own tick is what applies a finished job, with somebody on the farm, so this only watches the jobs: one is done when
 * its time has come, or when a tick took it off the farm since the last look.
 */
export class BuildPush implements AwayCheck {
  /** The jobs under way at the last look. One already done as the server starts is never told: it may have been. */
  private running: Map<PlayerId, Build>

  constructor(private readonly deps: BuildPushDeps) {
    this.running = this.jobsUnderWay()
  }

  async check(): Promise<void> {
    const before = this.running
    this.running = this.jobsUnderWay()
    for (const [playerId, job] of before) {
      if (this.running.get(playerId)?.startedAt === job.startedAt) continue
      await this.deps.push.tell(playerId, PUSH_EVENT.build, '', buildReadyWords(job))
    }
  }

  private jobsUnderWay(): Map<PlayerId, Build> {
    const now = this.deps.now()
    const jobs = new Map<PlayerId, Build>()
    for (const { id, builds } of this.deps.store.allPlayers()) {
      const job = builds.find(({ readyAt }) => now < readyAt)
      if (job) jobs.set(id, job)
    }
    return jobs
  }
}
