/** Brejo do Sapo. Coordinates are zero-based cell indices, with # for boardwalk and . for water. */
export const BREJO_DECK = [
  '....................',
  '....................',
  '....................',
  '....................',
  '....######..........',
  '....######..........',
  '........##..........',
  '........##..........',
  '........#########...',
  '........#########...',
  '...............##...',
  '...............##...',
  '...............##...',
  '...............##...',
  '...............##...',
  '...............##...',
  '....................',
  '....................',
  '....................',
  '....................',
] as const

export const BREJO_ENTRANCE = { x: 15, y: 15 } as const
export const BREJO_DOCKS = [
  { x: 4, y: 4 },
  { x: 16, y: 9 },
] as const

export function isBrejoDeck(x: number, y: number): boolean {
  return BREJO_DECK[y]?.[x] === '#'
}

/** Depth along the isometric axis, including the four boards from the landing to the map edge. */
export const BREJO_EXIT = { x: BREJO_ENTRANCE.x, y: BREJO_DECK.length - 1 } as const
export function brejoDistance(x: number, y: number): number {
  // The outside corner goes under with the landing. Otherwise the last dry cell
  // of the second lane would be cut off from the single-file exit for one wave step.
  if (x === BREJO_ENTRANCE.x + 1 && y === BREJO_ENTRANCE.y) return BREJO_EXIT.y - BREJO_ENTRANCE.y
  return Math.max(0, BREJO_EXIT.x + BREJO_EXIT.y - (x + y))
}

export const BREJO_MAX_DISTANCE_TILES = brejoDistance(BREJO_DOCKS[0].x, BREJO_DOCKS[0].y)
