import type { EpochMs } from '../player/PlayerDoc'
import type { FarmCommand } from './farmCommand'

/**
 * One command the server applied to a player's doc, as sent to that player: enough to apply it again, exactly, on
 * the client's confirmed copy. Entries arrive in the order the server applied them.
 */
export interface AppliedCommand {
  command: FarmCommand
  /** Authoritative room of a plot action, even if its owner is outside when a visitor takes a crop. */
  estufa?: true
  /** Server time the command ran at. */
  now: EpochMs
  /** Dice rolls it used (harvest quality). */
  rolls: number[]
  /** The client's sequence number when the player sent it; absent for the server's own commands. */
  seq?: number
}
