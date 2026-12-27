/**
 * The tree seeds (#149, owner 2026-12-16 "Fecha com 5 e 8"): what a pulled stump gives. Planted on grass one grows into
 * a tree (#150). The trees' names are Lucas's (2026-12-27): the small one is an aroeira, the big ones a
 * jequitibá and a pinheiro. Each id is also its atelier icon (the packet, #151).
 */
export const TREE_SEED = {
  id: 'semente-arvore',
  name: 'Semente de aroeira',
  /** What Danilo pays per seed. */
  sellPrice: 5,
} as const

/**
 * What a big broadleaf tree's stump gives instead (Lucas 2026-12-27): it grows into a big tree again, so felling them no longer
 * empties the game of big trees.
 */
export const BIG_TREE_SEED = {
  id: 'semente-arvore-grande',
  name: 'Semente de jequitibá',
  /** The common seed's price by the wood its tree gives, about three times as much. */
  sellPrice: 15,
} as const

/** The pine's own seed: a big tree too, so it costs and takes the same (Lucas 2026-12-27: each tree gives its seed). */
export const PINE_SEED = {
  id: 'semente-pinheiro',
  name: 'Semente de pinheiro',
  sellPrice: BIG_TREE_SEED.sellPrice,
} as const

/** Every tree seed, the common one first. */
export const TREE_SEEDS = [TREE_SEED, BIG_TREE_SEED, PINE_SEED] as const
export type TreeSeedId = (typeof TREE_SEEDS)[number]['id']

export function isTreeSeedId(id: unknown): id is TreeSeedId {
  return TREE_SEEDS.some((seed) => seed.id === id)
}
