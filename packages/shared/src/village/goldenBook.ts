import { GOLDEN_BOOK } from '../constants/donation'
import type { GoldenBookReply } from '../net/worldRoomProtocol'
import type { PlayerId } from '../player/PlayerDoc'

/** One line of the chapel's Golden Book: who, and the highest tier their own donations reached. */
export interface GoldenBookEntry {
  playerId: PlayerId
  /** The character's name when the tier was written. */
  name: string
  tier: number
}

/** The réis of a player's own total at which a tier opens (tiers start at GOLDEN_BOOK.firstTier). */
export function goldenTierStart(tier: number): number {
  const { firstTier, firstReis, growth, roundTo } = GOLDEN_BOOK
  return Math.round((firstReis * growth ** (tier - firstTier)) / roundTo) * roundTo
}

/** The highest tier a player's own total reached, or null below the first. */
export function goldenTierOf(donated: number): number | null {
  if (donated < goldenTierStart(GOLDEN_BOOK.firstTier)) return null
  let tier: number = GOLDEN_BOOK.firstTier
  while (donated >= goldenTierStart(tier + 1)) tier++
  return tier
}

/**
 * Writes (or raises) a player's line in the book when their total reached a higher tier than it shows. Returns the
 * tier newly written, or null when nothing changed.
 */
export function writeGoldenBook(
  book: GoldenBookEntry[],
  player: { playerId: PlayerId; name: string; donated: number },
): number | null {
  const tier = goldenTierOf(player.donated)
  if (tier === null) return null
  const line = book.find((entry) => entry.playerId === player.playerId)
  if (line && line.tier >= tier) return null
  if (line) Object.assign(line, { tier, name: player.name })
  else book.push({ playerId: player.playerId, name: player.name, tier })
  return tier
}

/** The book as read: highest tier first, then by name. */
export function goldenBookOrder(book: readonly GoldenBookEntry[]): GoldenBookEntry[] {
  return [...book].sort((a, b) => b.tier - a.tier || a.name.localeCompare(b.name, 'pt-BR'))
}

/** The book as a reader sees it: its first lines, and their own place when written. */
export function readGoldenBook(book: readonly GoldenBookEntry[], reader: PlayerId): GoldenBookReply {
  const ordered = goldenBookOrder(book)
  const index = ordered.findIndex((entry) => entry.playerId === reader)
  return {
    lines: ordered.slice(0, GOLDEN_BOOK.shownLines).map(({ name, tier }) => ({ name, tier })),
    own: index < 0 ? null : { place: index + 1, tier: ordered[index]!.tier },
    total: ordered.length,
  }
}
