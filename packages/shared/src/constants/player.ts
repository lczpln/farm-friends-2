/**
 * Starting values and bounds of a player's game state, from docs/design/game-design.md and the balance docs.
 * Values marked "proposed" are still open in design and may change in a later doc migration.
 */

/** Farm level (Nível): the only number on the HUD; gates unlocks (levels PR 8, decided). */
export const START_LEVEL = 1

/** The four light crafts (ofícios), each 1-10 (levels PR 8, decided). */
/** The crafts (ofícios): only fishing and cooking (Lucas, 2026-12-06); cutting and mining feed the Nível. */
export const CRAFT_IDS = ['pesca', 'cozinha'] as const
export const START_CRAFT_LEVEL = 1

/** Energy bar (design 6g, decided: 100 at start, grows every few levels). */
export const START_ENERGY_MAX = 100

/** Reputation bar from Malandro to Bom Vizinho, everyone starts in the middle (design 6, decided). */
export const REPUTATION_MIN = -100
export const REPUTATION_MAX = 100
export const START_REPUTATION = 0

/** New players cannot be stolen from for their first days (design 6, decided). */
export const NEWBIE_STEAL_PROTECTION_DAYS = 3

/** Harvest quality tiers, as in the old game (x1, x1.25, x1.75, x2.5 price). */
export const QUALITY_TIERS = 4

/** Money at the start, in réis. Proposed: the economy docs start everyone with nothing but seeds. */
export const START_REIS = 0

/** Story chapters run 1-5 (design 7, decided); a new farm starts in the first. */
export const START_STORY_CHAPTER = 1

/** The map a new player wakes up on. */
export const START_MAP_ID = 'farm'

/**
 * Seeds in the bag Tio Cedinho hands over with the deed, so the first harvest needs no shop. Proposed: enough for
 * the 16 plots the farm starts with.
 */
export const STARTER_SEEDS: Readonly<Record<string, number>> = { 'semente-rabanete': 10, 'semente-alface': 6 }
