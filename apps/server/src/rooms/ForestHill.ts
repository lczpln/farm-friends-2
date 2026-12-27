import {
  BRAZIL_UTC_OFFSET_MS,
  brazilDay,
  DAY_MS,
  FOREST_DOC_KEY,
  FOREST_FULL_POOL,
  FOREST_TAKEN,
  FOREST_SEED,
  grownSpot,
  FARM_COMMAND,
  FARM_REFUSAL,
  TREE_SEED_GROWTH,
  TREE_SEED_TREE,
  TREE_PLANT_ENERGY,
  TREE_STUMP_SAPLING_AT_MS,
  TREE_STUMP_REGROW_MS,
  WILD_FRAME,
  checkPlace,
  cutWild,
  countOf,
  removeItem,
  spendEnergy,
  forestStanding,
  isBigTreeFrame,
  isTreeFrame,
  treeSeedOf,
  blockForest,
  ForestGround,
  GROWN_WILD_FIRST_ID,
  plantedFootOf,
  type Ground,
  type GameMap,
  type Cell,
  type ForestDoc,
  type ForestTree,
  type ForestSowing,
  type PlantedForestTree,
  type PlantedPlace,
  type TreeSeedId,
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
  private readonly planting: ForestGround
  readonly doc: ForestDoc
  private readonly neighbours = new Map<number, number[]>()
  constructor(
    private store: GameStore,
    readonly map: GameMap,
    private ground: Ground,
    now: number,
    private roll: () => number = Math.random,
  ) {
    this.planting = new ForestGround(map, ground)
    this.spots = this.planting.spots
    const roots = [...this.spots.all()]
    if (roots.length !== FOREST_FULL_POOL || roots.some((s) => !isTreeFrame(s.frame)))
      throw new Error('Morro must have 200 harvestable trees')
    const stored = store.getWorldDoc<ForestDoc>(FOREST_DOC_KEY)
    this.doc = stored ?? { v: 2, day: brazilDay(now), trees: {}, planted: {}, nextId: GROWN_WILD_FIRST_ID }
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
    this.makeWayForTheMap()
    this.reblock()
  }
  /**
   * A new version of the map may stand on trees players planted (the mine's yard, Lucas 2026-12-26): each moves to the
   * nearest cell with room, whatever its age, so nobody loses one.
   */
  private makeWayForTheMap(): void {
    const inTheWay = this.plantedPlaces().filter((place) => !this.planting.hasGrassFor(place))
    if (inTheWay.length === 0) return
    for (const { id, u, v } of inTheWay) {
      const tree = this.doc.planted[id]!
      delete this.doc.planted[id]
      const way = (cell: Cell) => Math.hypot(cell.u - u, cell.v - v)
      const cells = this.roomForTrees().cells.filter((cell) => this.spots.inCell(cell.u, cell.v).length === 0)
      const [nearest] = [...cells].sort((a, b) => way(a) - way(b))
      if (nearest) this.doc.planted[id] = { ...tree, ...plantedFootOf(nearest) }
    }
    this.store.markWorldDirty(FOREST_DOC_KEY)
  }
  private reblock() {
    const planted = this.plantedPlaces().map((tree) => this.planting.pieceOf(tree))
    blockForest(this.map, (id) => this.isEmpty(id), planted)
  }
  private isEmpty(rootId: number): boolean {
    return this.doc.trees[rootId]?.stage === null
  }
  private plantedPlaces(): PlantedPlace[] {
    return Object.entries(this.doc.planted).map(([id, { u, v }]) => ({ id: Number(id), u, v }))
  }
  private allTrees(): ForestTree[] {
    return [...Object.values(this.doc.trees), ...Object.values(this.doc.planted)]
  }
  /** Where a seed can go now. */
  roomForTrees() {
    return this.planting.room((id) => this.isEmpty(id), this.plantedPlaces())
  }
  treesStandingOnHill(now: number): number {
    this.advance(now)
    return this.allTrees().filter((t) => forestStanding(t.stage)).length
  }
  private grow(now: number): boolean {
    let changed = false
    for (const tree of this.allTrees()) {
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
      } else if (
        tree.stage === WILD_FRAME.seedHole &&
        now >= tree.regrowAt - TREE_SEED_GROWTH[treeSeedOf(tree.tree)].growMs + DAY_MS
      ) {
        tree.stage = WILD_FRAME.seedSapling
        changed = true
      }
    }
    return changed
  }
  /** Puts a seed in the ground; a big one brings back the very tree the map has there, when that is a big one. */
  private sow(tree: ForestTree, seedId: TreeSeedId, now: number, root?: WildSpot) {
    const growth = TREE_SEED_GROWTH[seedId]
    const isBig = isBigTreeFrame(growth.tree)
    tree.stage = WILD_FRAME.seedHole
    tree.regrowAt = now + growth.growMs
    tree.tree = isBig && root && isBigTreeFrame(root.frame) ? root.frame : growth.tree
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
      const sown: number[] = []
      const places = this.plantedPlaces()
      for (const [id, near] of this.neighbours) {
        const tree = this.doc.trees[id]!
        if (tree.stage !== null || this.planting.isCrowded(id, places)) continue
        const count = near.filter((n) => !this.doc.trees[n] || forestStanding(this.doc.trees[n]!.stage)).length
        if (this.roll() < (0.15 * count) / 8 + 0.002) sown.push(id)
      }
      for (const id of sown) {
        // Birds bring the seed of the tree the place had: a big tree's place gets a big one back (Lucas 2026-12-27).
        const root = this.spots.get(id)!
        this.sow(this.doc.trees[id]!, treeSeedOf(root.frame), midnight, root)
      }
      planted ||= sown.length > 0
    }
    if (planted) this.reblock()
    if (this.grow(now) || dirty) this.store.markWorldDirty(FOREST_DOC_KEY)
  }
  /** One blow; says what it did, or why not. */
  work(doc: PlayerDoc, at: Vec2, request: ForestWork, now: number): CutResult | string {
    this.advance(now)
    const { pieceId } = request
    const root = this.spots.get(pieceId)
    const tree = root ? this.doc.trees[pieceId]! : this.doc.planted[pieceId]
    // Someone else pulled the planted tree's stump.
    if (!tree) return pieceId >= GROWN_WILD_FIRST_ID ? FOREST_TAKEN : FARM_REFUSAL.notWild
    // A swing aimed at a trunk cannot pull the stump left by someone else's final blow.
    if (request.stage !== tree.stage) return FOREST_TAKEN
    const spot = root ?? grownSpot(pieceId, { ...tree, at: tree as PlantedForestTree }, now)!
    const result = this.cut(doc, spot, at, tree, now)
    if (typeof result === 'string') return result
    if (!root && tree.stage === null) delete this.doc.planted[pieceId]
    this.store.markWorldDirty(FOREST_DOC_KEY)
    if (!result.standing) this.reblock()
    return result
  }
  /** One seed in a cell; the tree's id, or why not. */
  plant(doc: PlayerDoc, at: Vec2, { u, v, seedId }: Omit<ForestSowing, 'seq'>, now: number): number | string {
    this.advance(now)
    const far = checkPlace(this.map, at, { type: FOREST_SEED, u, v })
    if (far) return far
    if (countOf(doc.inventory, seedId) < 1) return FARM_REFUSAL.noSeed
    const noRoom = this.roomForTrees().refusal({ u, v })
    if (noRoom) return noRoom
    if (!spendEnergy(doc.energy, TREE_PLANT_ENERGY, now)) return FARM_REFUSAL.noEnergy
    removeItem(doc.inventory, seedId, 1)
    const root = this.spots.inCell(u, v)[0]
    const id = root?.id ?? this.doc.nextId++
    if (!root) {
      this.doc.planted[id] = { stage: null, tree: TREE_SEED_TREE, hits: 0, regrowAt: null, ...plantedFootOf({ u, v }) }
    }
    this.sow(root ? this.doc.trees[id]! : this.doc.planted[id]!, seedId, now, root)
    this.store.markWorldDirty(FOREST_DOC_KEY)
    this.reblock()
    return id
  }
  private cut(doc: PlayerDoc, spot: WildSpot, at: Vec2, tree: ForestTree, now: number) {
    const far = checkPlace(this.map, at, { type: FARM_COMMAND.cut, pieceId: spot.id }, 0, () => spot.position)
    if (far) return far
    // Borrow the player's inventory, progress and energy, never their farm's tiles or wilds.
    const { x: u, y: v } = spot.position
    const place = this.spots.get(spot.id) ? null : { u, v }
    const view: PlayerDoc = {
      ...doc,
      tiles: {},
      wilds: { [spot.id]: { stage: tree.stage, hits: tree.hits, regrowAt: null, at: place, tree: tree.tree } },
    }
    const hit = cutWild({ doc: view, wilds: this.spots, ground: this.ground, now, random: this.roll }, spot.id)
    if (typeof hit === 'string') return hit
    // A planted tree's pulled stump leaves nothing behind.
    const after = view.wilds[spot.id] ?? { stage: null, hits: 0, regrowAt: null }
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
