import type { PlayerId, PushDevice, PushEvent, PushSignUp } from '@ff2/shared'
import { and, arrayContains, desc, eq, inArray, not } from 'drizzle-orm'
import type { Database } from '../db/database'
import { pushDevices } from '../db/schema'

/** More than anybody plays on; past it the device not used for longest is dropped. */
export const MAX_DEVICES = 10

const wants = (event: PushEvent) => not(arrayContains(pushDevices.muted, [event]))

/** Where each player lets the game notify them. */
export class PushDevices {
  constructor(private readonly db: Database) {}

  /** Keeps a device for the player; one that was somebody else's (another account on the same phone) changes hands. */
  async add(playerId: PlayerId, { endpoint, keys, muted = [] }: PushSignUp): Promise<void> {
    const row = { playerId, p256dh: keys.p256dh, auth: keys.auth, muted, seenAt: new Date() }
    await this.db
      .insert(pushDevices)
      .values({ endpoint, ...row })
      .onConflictDoUpdate({ target: pushDevices.endpoint, set: row })
    const old = await this.db
      .select({ endpoint: pushDevices.endpoint })
      .from(pushDevices)
      .where(eq(pushDevices.playerId, playerId))
      .orderBy(desc(pushDevices.seenAt))
      .offset(MAX_DEVICES)
    if (old.length > 0) await this.forget(old.map((device) => device.endpoint))
  }

  /** The player's devices that want this news. */
  async of(playerId: PlayerId, event: PushEvent): Promise<PushDevice[]> {
    const rows = await this.db
      .select()
      .from(pushDevices)
      .where(and(eq(pushDevices.playerId, playerId), wants(event)))
    return rows.map(({ endpoint, p256dh, auth }) => ({ endpoint, keys: { p256dh, auth } }))
  }

  /** Everybody with a device that wants this news. */
  async playersWanting(event: PushEvent): Promise<Set<PlayerId>> {
    const rows = await this.db.selectDistinct({ playerId: pushDevices.playerId }).from(pushDevices).where(wants(event))
    return new Set(rows.map((row) => row.playerId))
  }

  async remove(playerId: PlayerId, endpoint: string): Promise<void> {
    await this.db.delete(pushDevices).where(and(eq(pushDevices.playerId, playerId), eq(pushDevices.endpoint, endpoint)))
  }

  /** The browser gave these up. */
  async forget(endpoints: string[]): Promise<void> {
    await this.db.delete(pushDevices).where(inArray(pushDevices.endpoint, endpoints))
  }
}
