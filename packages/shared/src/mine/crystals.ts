import type { MapPiece } from '../maps/GameMap'

/** The gems whose crystals grow at the foot of the deep floors' walls (floors 16 to 30). */
export type CrystalGem = 'amethyst' | 'topaz' | 'diamond'

export interface CrystalKind {
  gem: CrystalGem
  /** A tall cluster rings lower than a low one. */
  isTall: boolean
}

/** The deep mine's wall crystals by piece: scenery that never breaks and only rings when tapped. */
const CRYSTALS: ReadonlyMap<string, CrystalKind> = new Map([
  ['zona-mina-ametista', { gem: 'amethyst', isTall: true }],
  ['zona-mina-ametista-baixo', { gem: 'amethyst', isTall: false }],
  ['zona-mina-topazio', { gem: 'topaz', isTall: true }],
  ['zona-mina-topazio-baixo', { gem: 'topaz', isTall: false }],
  ['zona-mina-diamante', { gem: 'diamond', isTall: true }],
  ['zona-mina-diamante-baixo', { gem: 'diamond', isTall: false }],
])

/** What crystal a map piece is, or undefined for anything else. */
export function crystalOf({ piece }: Pick<MapPiece, 'piece'>): CrystalKind | undefined {
  return CRYSTALS.get(piece)
}
