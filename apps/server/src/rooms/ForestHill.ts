import {
  BRAZIL_UTC_OFFSET_MS,
  brazilDay,
  DAY_MS,
  FOREST_DOC_KEY,
  FOREST_FULL_POOL,
  FOREST_TAKEN,
  FOREST_SEED,
  FARM_COMMAND,
  FARM_REFUSAL,
  TREE_SEED,
  TREE_SEED_TREE,
  TREE_PLANT_ENERGY,
  TREE_SEED_GROW_MS,
  TREE_STUMP_SAPLING_AT_MS,
  TREE_STUMP_REGROW_MS,
  WILD_FRAME,
  checkPlace,
  cutWild,
  countOf,
  removeItem,
  spendEnergy,
  forestStanding,
  isTreeFrame,
  wildSpotsOf,
  blockForest,
  type Ground,
  type GameMap,
  type ForestDoc,
  type ForestTree,
  type ForestWork,
  type WildSpot,
  type PlayerDoc,
  type Vec2,
  type CutResult,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'

/** One hill per server. The weather reads it even when the last visitor has gone. */
export class ForestHill {
  readonly spots
  readonly doc: ForestDoc
  private readonly neighbours = new Map<number, number[]>()
  constructor(
    private store: GameStore,
    readonly map: GameMap,
    private ground: Ground,
    now: number,
    private roll: () => number = Math.random,
  ) {
    this.spots = wildSpotsOf(map)
    const roots = [...this.spots.all()]
    if (roots.length !== FOREST_FULL_POOL || roots.some((s) => !isTreeFrame(s.frame)))
      throw new Error('Morro must have 200 harvestable trees')
    const stored = store.getWorldDoc<ForestDoc>(FOREST_DOC_KEY)
    this.doc = stored ?? { v: 1, day: brazilDay(now), trees: {} }
    if (!stored) {
      for (const spot of roots)
        this.doc.trees[spot.id] = { stage: spot.frame, tree: spot.frame, hits: 0, regrowAt: null }
      store.setWorldDoc(FOREST_DOC_KEY, this.doc)
    }
    // Scenery along the border is evergreen. Only the eight nearest trunks take part, including those outside.
    const trunks = map.pieces.filter((p) => isTreeFrame(p.piece))
    for (const spot of roots) {
      if (!this.doc.trees[spot.id]) throw new Error('Missing Morro root ' + spot.id)
      const distance = (p: Vec2) => Math.hypot(spot.position.x - p.x, spot.position.y - p.y)
      this.neighbours.set(
        spot.id,
        trunks
          .filter((p) => p.id !== spot.id)
          .sort((a, b) => distance(a.position) - distance(b.position))
          .slice(0, 8)
          .map((p) => p.id),
      )
    }
    this.reblock()
  }
  private reblock() {
    blockForest(this.map, (id) => this.doc.trees[id]?.stage === null)
  }
  treesStandingOnHill(now: number): number {
    this.advance(now)
    return Object.values(this.doc.trees).filter((t) => forestStanding(t.stage)).length
  }
  private grow(now: number): boolean {
    let changed = false
    for (const tree of Object.values(this.doc.trees)) {
      if (tree.regrowAt === null) continue
      if (now >= tree.regrowAt) {
        tree.stage = tree.tree
        tree.regrowAt = null
        tree.hits = 0
        changed = true
      } else if (
        tree.stage === WILD_FRAME.stump &&
        now >= tree.regrowAt - TREE_STUMP_REGROW_MS + TREE_STUMP_SAPLING_AT_MS
      ) {
        tree.stage = WILD_FRAME.stumpSapling
        changed = true
      } else if (tree.stage === WILD_FRAME.seedHole && now >= tree.regrowAt - TREE_SEED_GROW_MS + DAY_MS) {
        tree.stage = WILD_FRAME.seedSapling
        changed = true
      }
    }
    return changed
  }
  private sow(tree: ForestTree, now: number) {
    tree.stage = WILD_FRAME.seedHole
    tree.regrowAt = now + TREE_SEED_GROW_MS
    tree.tree = TREE_SEED_TREE
    tree.hits = 0
  }
  /** Catch up at each missed Brasília midnight. A seed landing today cannot seed another spot on the same day. */
  advance(now: number): void {
    let dirty = false
    let planted = false
    const day = brazilDay(now)
    while (this.doc.day < day) {
      const midnight = ++this.doc.day * DAY_MS - BRAZIL_UTC_OFFSET_MS
      dirty = true
      this.grow(midnight)
      const seeds: ForestTree[] = []
      for (const [id, near] of this.neighbours) {
        const tree = this.doc.trees[id]!
        if (tree.stage !== null) continue
        const count = near.filter((n) => !this.doc.trees[n] || forestStanding(this.doc.trees[n]!.stage)).length
        if (this.roll() < (0.15 * count) / 8 + 0.002) seeds.push(tree)
      }
      for (const tree of seeds) this.sow(tree, midnight)
      planted ||= seeds.length > 0
    }
    if (planted) this.reblock()
    if (this.grow(now) || dirty) this.store.markWorldDirty(FOREST_DOC_KEY)
  }
  work(doc: PlayerDoc, at: Vec2, request: ForestWork, now: number): CutResult | string | null {
    this.advance(now)
    const spot = this.spots.get(request.pieceId)
    if (!spot) return FARM_REFUSAL.notWild
    const tree = this.doc.trees[spot.id]!
    // A swing aimed at a trunk cannot pull the stump left by someone else's final blow.
    if (request.stage !== tree.stage) return FOREST_TAKEN
    const result = tree.stage === null ? this.plant(doc, spot, at, tree, now) : this.cut(doc, spot, at, tree, now)
    if (typeof result !== 'string') {
      this.store.markWorldDirty(FOREST_DOC_KEY)
      if (!result || !result.standing) this.reblock()
    }
    return result
  }
  private plant(doc: PlayerDoc, spot: WildSpot, at: Vec2, tree: ForestTree, now: number) {
    const far = checkPlace(this.map, at, { type: FOREST_SEED, u: spot.u, v: spot.v })
    if (far) return far
    if (countOf(doc.inventory, TREE_SEED.id) < 1) return FARM_REFUSAL.noSeed
    if (!spendEnergy(doc.energy, TREE_PLANT_ENERGY, now)) return FARM_REFUSAL.noEnergy
    removeItem(doc.inventory, TREE_SEED.id, 1)
    this.sow(tree, now)
    return null
  }
  private cut(doc: PlayerDoc, spot: WildSpot, at: Vec2, tree: ForestTree, now: number) {
    const far = checkPlace(this.map, at, { type: FARM_COMMAND.cut, pieceId: spot.id })
    if (far) return far
    // Borrow the player's inventory, progress and energy, never their farm's tiles or wilds.
    const view = {
      ...doc,
      tiles: {},
      wilds: { [spot.id]: { stage: tree.stage, hits: tree.hits, regrowAt: null, at: null } },
    }
    const hit = cutWild({ doc: view, wilds: this.spots, ground: this.ground, now, random: this.roll }, spot.id)
    if (typeof hit === 'string') return hit
    const after = view.wilds[spot.id]!
    tree.hits = after.hits
    if (hit.felled) {
      tree.stage = after.stage
      // The hill is everyone's: its stumps take the same time whoever felled the tree (a farm's own pace is #361).
      tree.regrowAt = after.regrowAt === null ? null : now + TREE_STUMP_REGROW_MS
    }
    return hit
  }
}

const hills = new WeakMap<GameStore, ForestHill>()
export function forestOf(deps: {
  store: GameStore
  maps: { morro: GameMap; morroGround: Ground }
  now: () => number
  random: () => number
}): ForestHill {
  let hill = hills.get(deps.store)
  if (!hill) {
    hill = new ForestHill(deps.store, deps.maps.morro, deps.maps.morroGround, deps.now(), deps.random)
    hills.set(deps.store, hill)
  }
  return hill
}
