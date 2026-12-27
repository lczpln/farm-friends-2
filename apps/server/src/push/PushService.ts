import { PUSH_SHEETS, type EpochMs, type PlayerId, type PushDevice, type PushEvent, type PushSheet } from '@ff2/shared'
import type { PushDevices } from './PushDevices'

/** Hands one notification to a device's push service. False when that device is gone for good. */
export type PushSender = (device: PushDevice, sheet: PushSheet) => Promise<boolean>

/** What the rest of the server sees of the notifications. */
export interface PlayerPush {
  tell(playerId: PlayerId, event: PushEvent, about?: string): Promise<void>
}

export interface PushDeps {
  devices: Pick<PushDevices, 'of' | 'forget'>
  send: PushSender
  /** Whether the player is in the game now: there the game itself tells them. */
  isPlaying: (playerId: PlayerId) => boolean
  now: () => EpochMs
  onError: (error: unknown) => void
}

/**
 * The game's notifications on the phones of players who are away. Whatever happens in the game calls `tell` with a
 * line of `PUSH_SHEETS`; who is playing, repeated news and dead devices are dealt with here, once for every event.
 */
export class PushService implements PlayerPush {
  /** Until when each piece of news stays quiet. */
  private readonly quiet = new Map<string, EpochMs>()

  constructor(private readonly deps: PushDeps) {}

  /** `about`: what tells one such news from another (who is robbing). Never throws: the game goes on without it. */
  async tell(playerId: PlayerId, event: PushEvent, about = ''): Promise<void> {
    const { devices, send, isPlaying, onError } = this.deps
    const sheet = PUSH_SHEETS[event]
    if (isPlaying(playerId) || this.wasToldLately(JSON.stringify([playerId, event, about]), sheet.quietMs)) return
    try {
      const gone: string[] = []
      const deliver = async (device: PushDevice) => {
        if (!(await send(device, sheet))) gone.push(device.endpoint)
      }
      const results = await Promise.allSettled((await devices.of(playerId)).map(deliver))
      for (const result of results) if (result.status === 'rejected') onError(result.reason)
      if (gone.length > 0) await devices.forget(gone)
    } catch (error) {
      onError(error)
    }
  }

  private wasToldLately(news: string, quietMs: number): boolean {
    const now = this.deps.now()
    for (const [key, until] of this.quiet) if (until <= now) this.quiet.delete(key)
    if (this.quiet.has(news)) return true
    this.quiet.set(news, now + quietMs)
    return false
  }
}
