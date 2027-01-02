import {
  blockFarmGround,
  parseRepairsView,
  parseRockMarks,
  rockMarkAge,
  repairsView,
  hasWeatherStationSite,
  cellsOfPiece,
  GROUND_TERRAIN,
  isFallenTree,
  isStormFelledTree,
  isWildFrame,
  grownPiece,
  grownSpot,
  grownSpots,
  isGrownWildId,
  pieceAt,
  placeOfWild,
  placeSpot,
  standingPieceOf,
  tileToWorld,
  isRipeFruitTree,
  treeForFrame,
  vec2,
  wildNow,
  wildSheetOf,
  type GameMap,
  type GroundPolygon,
  type MapPiece,
  type RockMark,
  type Vec2,
  type WildPlace,
  type WildSpot,
} from '@ff2/shared'
import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { PIECE_LOOPS } from '../constants/motion'
import type { GroundShadows } from '../world/GroundShadows'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'
import { treeLook } from '../world/pieceName'
import { windOver } from '../world/SceneWind'
import type { ShadowStamp } from '../world/pieceShadow'
import { standPiece } from '../world/StandingPieces'
import type { FarmSession } from './FarmSession'
import { isRockSpot, RockMarks, rubbleStrength } from './RockMarks'

/** A room view carries no planting time, so any time reads it the same. */
const VIEW_NEEDS_NO_TIME = 0

/** What stands on a wild spot as the screen should show it: a frame, or null for clear ground. */
type StageOf = (spot: WildSpot) => string | null
/** The blows already struck on what stands on a wild spot (0 when nobody struck it). */
type HitsOf = (spot: WildSpot) => number

/** Where a wild spot stands now (null: the map's own spot). */
type PlaceOf = (spot: WildSpot) => WildPlace | null

/** One wild piece as the room shows it. */
interface WildView {
  stage: string
  /** The blows struck on it. */
  hits: number
  moved: boolean
  u: number
  v: number
}

/**
 * A visitor reads worked pieces from the room (by piece id; stage '' is clear ground, no entry the map's own piece),
 * and every thing that grew by itself (#147).
 */
export interface WildStagesView {
  repairs?: string
  rockMarks?: string
  wilds?: {
    get(key: string): WildView | undefined
    forEach(each: (view: WildView, key: string) => void): void
  }
}

/** How FarmWilds learns what stands where; the owner's from the doc, a visitor's from the room. */
export interface WildSource {
  stationSite: () => boolean
  stageOf: StageOf
  hitsOf?: HitsOf
  placeOf: PlaceOf
  /** The things standing that grew by themselves (#147): no map piece, their stage is their frame. */
  grown: () => readonly WildSpot[]
  /** Where rocks broke in the last day. */
  rockMarks: () => readonly RockMark[]
}

/** What else on the farm follows the wild things that come and go (#147). */
export interface WildHooks {
  /** A piece stands at a new foot (tiles): whatever else tracks its place follows. */
  placed?: (pieceId: number, foot: Vec2) => void
  /** A thing grew by itself: its image is new (tap targets). `fresh` when it grew while the farm is on screen. */
  added?: (piece: MapPiece, image: Phaser.GameObjects.Image, fresh: boolean) => void
  /** A piece's image is new or shows another frame: whatever reads its picture follows (what hides the farmer). */
  redrawn?: (image: Phaser.GameObjects.Image) => void
  /** A thing that grew is gone (broken, cut): its image is about to go. */
  removed?: (pieceId: number, image: Phaser.GameObjects.Image) => void
  /**
   * A piece grew on its own spot while the farm is on screen (#149): a stump shows its sapling, the sapling becomes
   * the tree, twigs fall again. Not what a blow left (a felled tree's stump).
   */
  grew?: (spot: WildSpot, image: Phaser.GameObjects.Image, frame: string) => void
  /** A tree's ripe fruit was taken while the farm is on screen, by anybody: `image` shows it without the fruit. */
  fruitPicked?: (image: Phaser.GameObjects.Image) => void
  /**
   * A storm blew a big tree down while the farm is on screen (#305): `image` now shows the trunk lying at `spot`,
   * `standing` is the tree it was and `shadow` the one that tree cast.
   */
  fell?: (spot: WildSpot, image: Phaser.GameObjects.Image, standing: string, shadow?: ShadowStamp) => void
  /** Whether a piece still has to look as it does: a blow on its way to it has not landed on screen. */
  holds?: (pieceId: number) => boolean
  /** The garden fence's footprints now (#139): drawn from the doc, they block the ground too. */
  fence?: () => readonly GroundPolygon[]
  /** Whether the bridge is mended (#272): its deck is walkable ground then. */
  bridgeOpen?: () => boolean
  secondLevel?: () => number
  bicaLevel?: () => number
}

/** What the wild things stand on: the farm being played, or a picture of it. */
export type WildGround = Pick<FarmSession, 'store' | 'ground' | 'wilds'>

/**
 * The farm's wild pieces on screen (weeds, small trees, stumps): each map piece image shows what stands there now,
 * from the owner's doc (or, for a visitor, the room). A felled tree shows its stump, cleared ground shows nothing,
 * and weeds and stumps grow back with time. When a piece is cleared away its footprint stops blocking the farmer.
 */
export class FarmWilds {
  private readonly images = new Map<number, Phaser.GameObjects.Image>()
  private readonly shown = new Map<number, string | null>()
  private readonly shownHits = new Map<number, number>()
  private readonly shownAt = new Map<number, string>()
  private readonly rockMarks: RockMarks
  /** Things that grew by themselves on screen, by doc key, with the frame each shows. */
  private readonly grownShown = new Map<number, WildSpot>()
  /** Things that grow before the first sync were there when the farm opened: no pop for them. */
  private synced = false
  /** The map's ground dressing (tufts, flowers, pebbles), hidden while a storm's trunk lies over it (#305). */
  private readonly dressing: { piece: MapPiece; image: Phaser.GameObjects.Image }[] = []

  constructor(
    private readonly map: GameMap,
    private readonly session: WildGround,
    pieceImages: readonly Phaser.GameObjects.Image[],
    private readonly shadows: GroundShadows,
    private readonly source: WildSource,
    private readonly scene: Phaser.Scene,
    private readonly hooks: WildHooks = {},
  ) {
    for (const spot of session.wilds.all()) {
      const index = map.pieces.findIndex((piece) => piece.id === spot.id)
      const image = pieceImages[index]
      if (image) this.images.set(spot.id, image)
    }
    map.pieces.forEach((piece, index) => {
      const image = pieceImages[index]
      if (image && piece.footprint.length === 0 && !isWildFrame(piece.piece)) this.dressing.push({ piece, image })
    })
    this.rockMarks = new RockMarks(scene)
    this.sync()
  }

  /** On the owner's farm: what the predicted doc says, at the game's time. */
  static fromDoc(session: WildGround): WildSource {
    const { store, ground } = session
    return {
      stationSite: () => hasWeatherStationSite(repairsView(store.doc, store.now())),
      stageOf: (spot) => wildNow(store.doc, ground, spot, store.now()).stage,
      hitsOf: (spot) => wildNow(store.doc, ground, spot, store.now()).hits,
      placeOf: (spot) => placeOfWild(store.doc, spot.id),
      grown: () => grownSpots(store.doc, store.now()),
      rockMarks: () => store.doc.rockMarks,
    }
  }

  /** As a visitor: what the room shows. */
  static fromRoom(view: WildStagesView): WildSource {
    let marksJson: string | undefined
    let marks: readonly RockMark[] = []
    return {
      rockMarks: () => {
        if (view.rockMarks !== marksJson) {
          marksJson = view.rockMarks
          marks = parseRockMarks(marksJson)
        }
        return marks
      },
      stationSite: () => hasWeatherStationSite(parseRepairsView(view.repairs)),
      stageOf: (spot) => {
        const stage = view.wilds?.get(String(spot.id))?.stage
        return stage === undefined ? spot.frame : stage === '' ? null : stage
      },
      hitsOf: (spot) => view.wilds?.get(String(spot.id))?.hits ?? 0,
      placeOf: (spot) => {
        const entry = view.wilds?.get(String(spot.id))
        return entry?.moved ? { u: entry.u, v: entry.v } : null
      },
      grown: () => {
        const grown: WildSpot[] = []
        view.wilds?.forEach((entry, key) => {
          const id = Number(key)
          if (!isGrownWildId(id) || entry.stage === '') return
          // The room sends the stage the time makes (a planted seed's sprout, #150): no time is left to apply.
          const state = { stage: entry.stage, hits: 0, regrowAt: null, at: { u: entry.u, v: entry.v } }
          const spot = grownSpot(id, state, VIEW_NEEDS_NO_TIME)
          if (spot) grown.push(spot)
        })
        return grown
      },
    }
  }

  /** The image of a wild piece (for its outline, shakes and falls). */
  imageOf(pieceId: number): Phaser.GameObjects.Image | undefined {
    return this.images.get(pieceId)
  }

  /** New growth lives outside the map's piece layer. Keep foreground scenery clear of its tap targets. */
  *grownImages(): Iterable<Phaser.GameObjects.Image> {
    for (const id of this.grownShown.keys()) {
      const image = this.images.get(id)
      if (image?.visible) yield image
    }
  }

  /** The frame standing on a wild piece now, or null. */
  stageNow(pieceId: number): string | null {
    const spot = this.session.wilds.get(pieceId)
    if (spot) return this.source.stageOf(spot)
    return this.source.grown().find((grown) => grown.id === pieceId)?.frame ?? null
  }

  /** A wild piece where it stands on screen, whoever's farm this is. */
  spotOnScreen(pieceId: number): WildSpot | undefined {
    const mapSpot = this.session.wilds.get(pieceId)
    return mapSpot ? placeSpot(mapSpot, this.source.placeOf(mapSpot)) : this.grownShown.get(pieceId)
  }

  /** A thing that grew or was planted, as a piece with the ground it covers, while it stands on screen. */
  pieceOnScreen(pieceId: number): MapPiece | undefined {
    const spot = this.grownShown.get(pieceId)
    return spot && this.grownPieceOf(spot)
  }

  /** The picture of the fruit tree that stands in a cell. */
  fruitTreeIn(u: number, v: number): Phaser.GameObjects.Image | undefined {
    for (const spot of this.grownShown.values())
      if (spot.u === u && spot.v === v && treeForFrame(spot.frame)) return this.images.get(spot.id)
    return undefined
  }

  /** Whether a wild piece blocks the ground (a footprint the farmer works from beside, not from on top). */
  isSolid(pieceId: number): boolean {
    const mapPiece = this.map.pieces.find((piece) => piece.id === pieceId)
    if (mapPiece) return mapPiece.footprint.length > 0
    const frame = this.grownShown.get(pieceId)?.frame
    return frame !== undefined && (this.session.wilds.templateOf(frame)?.footprint.length ?? 0) > 0
  }

  /** Brings every wild piece's image up to what stands now. Cheap: compares one string per piece. */
  sync(): void {
    let cleared = this.syncGrown()
    let trunks = !this.synced
    for (const mapSpot of this.session.wilds.all()) {
      if (this.hooks.holds?.(mapSpot.id)) continue
      const at = this.source.placeOf(mapSpot)
      const spot = placeSpot(mapSpot, at)
      const stage = this.source.stageOf(spot)
      const previous = this.shown.get(spot.id)
      const hits = this.source.hitsOf?.(spot) ?? 0
      const placeKey = at ? `${at.u},${at.v}` : ''
      const moved = this.shownAt.get(spot.id) !== placeKey && (at !== null || this.shownAt.has(spot.id))
      if (
        !moved &&
        this.shown.has(spot.id) &&
        this.shown.get(spot.id) === stage &&
        this.shownHits.get(spot.id) === hits
      ) {
        continue
      }
      if (moved) {
        this.shownAt.set(spot.id, placeKey)
        this.moveImage(spot, at)
        cleared = true
        // Show it again where it stands now.
        this.shown.delete(spot.id)
      }
      this.shownHits.set(spot.id, hits)
      const image = this.images.get(spot.id)
      if (image && isRockSpot(spot)) this.rockMarks.updateCrack(spot, stage, hits, image)
      if (this.shown.has(spot.id) && this.shown.get(spot.id) === stage) continue
      // Clear ground on either side of the change moves a footprint.
      if (stage === null || this.shown.get(spot.id) === null) cleared = true
      const grew = this.synced && !moved && this.shown.has(spot.id) && grewFrom(this.shown.get(spot.id)!, stage)
      const fell = this.synced && previous && isStormFelledTree(previous) && isFallenTree(stage)
      if (isFallenTree(stage) !== isFallenTree(previous ?? null)) {
        trunks = true
        cleared = true
      }
      this.shown.set(spot.id, stage)
      const shadow = this.shadows.stampOf(spot.id)
      this.show(spot, stage)
      if (grew && image && stage !== null) this.hooks.grew?.(spot, image, stage)
      if (fell && image && previous) this.hooks.fell?.(spot, image, previous, shadow)
    }
    if (cleared) this.reblock()
    if (trunks) this.hideDressingUnderTrunks()
    this.syncRubble()
    this.synced = true
  }

  /** The gravel where rocks broke fades back to grass with time; on tilled soil it never hides the soil or its water. */
  private syncRubble(): void {
    const kept = new Set<number>()
    const now = this.session.store.now()
    for (const mark of this.source.rockMarks()) {
      if (this.hooks.holds?.(mark.id)) {
        kept.add(mark.id)
        continue
      }
      const strength = rubbleStrength(rockMarkAge(mark, now))
      const terrain = this.session.ground.terrainOf(Math.floor(mark.u), Math.floor(mark.v))
      if (strength <= 0 || terrain === GROUND_TERRAIN.tilled) continue
      kept.add(mark.id)
      this.rockMarks.showRubble(mark.id, vec2(mark.u, mark.v), strength)
    }
    this.rockMarks.keepRubble(kept)
  }

  /** The tufts and flowers under a storm's trunk hide while it lies there, and show again once it is chopped (#305). */
  private hideDressingUnderTrunks(): void {
    const covered = new Set<string>()
    for (const piece of this.map.pieces) {
      const stage = this.shown.get(piece.id)
      if (!stage || !isFallenTree(stage)) continue
      const mapSpot = this.session.wilds.get(piece.id)
      const lying = standingPieceOf(this.session.wilds, piece, mapSpot ? this.source.placeOf(mapSpot) : null, stage)
      for (const cell of cellsOfPiece(lying)) covered.add(`${cell.u},${cell.v}`)
    }
    for (const { piece, image } of this.dressing) {
      image.setVisible(!covered.has(`${Math.floor(piece.position.x)},${Math.floor(piece.position.y)}`))
    }
  }

  /**
   * Things that grew by themselves come and go (#147): a new one gets its image (popping up with dust when it grew
   * while the farm is on screen), a broken or cut one loses it. Returns whether any footprint came or went.
   */
  private syncGrown(): boolean {
    let changed = false
    const now = new Set<number>()
    for (const spot of this.source.grown()) {
      now.add(spot.id)
      if (this.hooks.holds?.(spot.id)) continue
      const shown = this.grownShown.get(spot.id)
      if (shown?.frame === spot.frame) {
        this.showGrownHits(spot)
        continue
      }
      if (shown && this.changeGrownFrame(shown, spot)) {
        changed = true
        continue
      }
      if (shown) this.dropGrown(spot.id)
      // A tree whose fruit was taken stood there all along: it never springs up anew.
      const isPicked = shown !== undefined && isRipeFruitTree(shown.frame)
      this.addGrown(spot, this.synced && !isPicked)
      if (isPicked) this.hooks.fruitPicked?.(this.images.get(spot.id)!)
      changed = true
    }
    for (const id of [...this.grownShown.keys()]) {
      if (now.has(id) || this.hooks.holds?.(id)) continue
      this.dropGrown(id)
      changed = true
    }
    return changed
  }

  /** `isNew`: it springs up on screen. */
  private addGrown(spot: WildSpot, isNew: boolean): void {
    const piece = this.grownPieceOf(spot)
    const image = addPieceImage(this.scene, piece)
    this.images.set(spot.id, image)
    this.grownShown.set(spot.id, spot)
    const atlas = this.scene.textures.get(PIECES_ATLAS_KEY)
    this.shadows.replace(spot.id, shadowStampOf(atlas, image.name, piece, image.x, image.y))
    this.hooks.redrawn?.(image)
    this.hooks.added?.(piece, image, isNew)
    this.showGrownHits(spot)
  }

  /**
   * A planted seed grows a stage, or the tree it became is felled (#150): the same image takes the new frame (a felled
   * tree falls from it), its taps follow the frame and growth pops. False when the image cannot simply take the frame
   * (it moved, or a looping piece is involved): then it is made anew.
   */
  private changeGrownFrame(shown: WildSpot, spot: WildSpot): boolean {
    const image = this.images.get(spot.id)
    const samePlace = shown.position.x === spot.position.x && shown.position.y === spot.position.y
    const loops = PIECE_LOOPS[shown.frame] !== undefined || PIECE_LOOPS[spot.frame] !== undefined
    if (!image || !samePlace || loops || image instanceof Phaser.GameObjects.Sprite) return false
    const piece = this.grownPieceOf(spot)
    this.hooks.removed?.(spot.id, image)
    const look = treeLook(spot.frame, spot.id)
    image.setFrame(look).setName(look)
    standPiece(image, piece)
    this.grownShown.set(spot.id, spot)
    const atlas = this.scene.textures.get(PIECES_ATLAS_KEY)
    this.shadows.replace(spot.id, shadowStampOf(atlas, look, piece, image.x, image.y))
    this.hooks.redrawn?.(image)
    this.hooks.added?.(piece, image, false)
    if (this.synced && grewFrom(shown.frame, spot.frame)) this.hooks.grew?.(spot, image, spot.frame)
    return true
  }

  /** A grown thing as a map piece: its frame's footprint, or none for a frame no map piece has (a planted seed). */
  private grownPieceOf(spot: WildSpot): MapPiece {
    return (
      grownPiece(this.session.wilds, spot) ?? { id: spot.id, piece: spot.frame, position: spot.position, footprint: [] }
    )
  }

  private showGrownHits(spot: WildSpot): void {
    const image = this.images.get(spot.id)
    if (!image || !isRockSpot(spot)) return
    const hits = this.source.hitsOf?.(spot) ?? 0
    if (this.shownHits.get(spot.id) === hits) return
    this.shownHits.set(spot.id, hits)
    this.rockMarks.updateCrack(spot, spot.frame, hits, image)
  }

  private dropGrown(id: number): void {
    const spot = this.grownShown.get(id)
    const image = this.images.get(id)
    this.grownShown.delete(id)
    this.images.delete(id)
    this.shownHits.delete(id)
    this.shadows.replace(id, null)
    if (spot && isRockSpot(spot)) this.rockMarks.clearCrack(id)
    if (!image) return
    this.hooks.removed?.(id, image)
    image.destroy()
  }

  /** Puts a piece's image on its new foot, drawn in front of or behind what it now stands beside. */
  private moveImage(spot: WildSpot, at: WildPlace | null): void {
    const image = this.images.get(spot.id)
    const piece = this.map.pieces.find((p) => p.id === spot.id)
    if (!image || !piece) return
    const foot = tileToWorld(spot.position.x, spot.position.y, vec2())
    image.setPosition(foot.x, foot.y)
    standPiece(image, pieceAt(piece, at))
    this.hooks.placed?.(spot.id, vec2(spot.position.x, spot.position.y))
  }

  private show(spot: WildSpot, stage: string | null): void {
    const image = this.images.get(spot.id)
    if (!image) return
    const foot = tileToWorld(spot.position.x, spot.position.y, vec2())
    image.setVisible(stage !== null)
    if (stage === null) {
      this.shadows.replace(spot.id, null)
      return
    }
    const look = treeLook(stage, spot.id)
    const loop = stage === spot.frame ? PIECE_LOOPS[look] : undefined
    if (image instanceof Phaser.GameObjects.Sprite) {
      if (loop && image.scene.anims.exists(loop)) windOver(image.scene).sway(image, loop, { fromRest: true })
      else image.stop()
    }
    if (!loop) image.setFrame(look)
    this.hooks.redrawn?.(image)
    const found = this.map.pieces.find((p) => p.id === spot.id)
    const piece = found && pieceAt(found, this.source.placeOf(spot))
    const atlas = image.scene.textures.get(PIECES_ATLAS_KEY)
    this.shadows.replace(spot.id, piece ? shadowStampOf(atlas, look, piece, foot.x, foot.y) : null)
  }

  /**
   * Takes a piece's ground shadow away while something else shows it (a storm's trunk still falling, #305). Returns
   * what puts it back as it stands then.
   */
  withoutShadow(pieceId: number): () => void {
    this.shadows.replace(pieceId, null)
    return () => {
      const mapSpot = this.session.wilds.get(pieceId)
      if (!mapSpot) return
      const spot = placeSpot(mapSpot, this.source.placeOf(mapSpot))
      this.show(spot, this.source.stageOf(spot))
    }
  }

  /** The ground blocks again from scratch (the garden fence moved). */
  reblockGround(): void {
    this.reblock()
  }

  /** The farm's ground blockers again: the map's, minus the footprints of pieces cleared away, plus what grew. */
  private reblock(): void {
    const grown: MapPiece[] = []
    for (const spot of this.grownShown.values()) {
      const piece = grownPiece(this.session.wilds, spot)
      if (piece) grown.push(piece)
    }
    blockFarmGround(
      this.map.collision,
      this.map,
      (piece) => {
        if (piece.piece === 'estacao' && !this.source.stationSite()) return { cleared: true }
        const stage = this.shown.get(piece.id)
        if (stage === null) return { cleared: true }
        const mapSpot = this.session.wilds.get(piece.id)
        const at = mapSpot ? this.source.placeOf(mapSpot) : null
        return { cleared: false, at, piece: standingPieceOf(this.session.wilds, piece, at, stage ?? null) }
      },
      grown,
      this.hooks.fence?.() ?? [],
      this.hooks.bridgeOpen?.() ?? false,
      this.hooks.bicaLevel?.(),
      this.hooks.secondLevel?.(),
    )
  }
}

/** Whether a piece's change of frame is growth (a stump's sapling, the tree, twigs again), not what a blow left. */
function grewFrom(before: string | null, after: string | null): boolean {
  if (after === null || after === before) return false
  return before === null || wildSheetOf(before)?.after.stage !== after
}
