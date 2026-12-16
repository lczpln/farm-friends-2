import {
  blockFarmGround,
  GROUND_TERRAIN,
  pieceAt,
  placeOfWild,
  placeSpot,
  tileToWorld,
  vec2,
  wildNow,
  type GameMap,
  type Vec2,
  type WildPlace,
  type WildSpot,
} from '@ff2/shared'
import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { PIECE_LOOPS } from '../constants/motion'
import type { GroundShadows } from '../world/GroundShadows'
import { depthOfPiece } from '../world/depth'
import { shadowStampOf } from '../world/PieceLayer'
import type { FarmSession } from './FarmSession'
import { isRockSpot, RockMarks } from './RockMarks'

/** What stands on a wild spot as the screen should show it: a frame, or null for clear ground. */
type StageOf = (spot: WildSpot) => string | null
/** The blows already struck on what stands on a wild spot (0 when unknown, as for a visitor). */
type HitsOf = (spot: WildSpot) => number

/** Where a wild spot stands now (null: the map's own spot). */
type PlaceOf = (spot: WildSpot) => WildPlace | null

/** A visitor reads worked pieces from the room (by piece id; stage '' is clear ground, no entry the map's own piece). */
export interface WildStagesView {
  wilds?: { get(key: string): { stage: string; moved: boolean; u: number; v: number } | undefined }
}

/** How FarmWilds learns what stands where; the owner's from the doc, a visitor's from the room. */
export interface WildSource {
  stageOf: StageOf
  hitsOf?: HitsOf
  placeOf: PlaceOf
}

/**
 * The farm's wild pieces on screen (weeds, small trees, stumps): each map piece image shows what stands there now,
 * from the owner's doc (or, for a visitor, the room). A felled tree shows its stump, cleared ground shows nothing,
 * and weeds and stumps grow back with time. When a piece is cleared away its footprint stops blocking the farmer.
 */
export class FarmWilds {
  private readonly images = new Map<number, Phaser.GameObjects.Image>()
  private readonly shown = new Map<number, string | null>()
  private readonly shownHits = new Map<number, number>()
  private readonly shownTilled = new Map<number, boolean>()
  private readonly shownAt = new Map<number, string>()
  private readonly rockMarks: RockMarks | undefined

  constructor(
    private readonly map: GameMap,
    private readonly session: FarmSession,
    pieceImages: readonly Phaser.GameObjects.Image[],
    private readonly shadows: GroundShadows,
    private readonly source: WildSource,
    /** A piece stands at a new foot (tiles): whatever else tracks its place follows. */
    private readonly onPlaced: (pieceId: number, foot: Vec2) => void = () => {},
  ) {
    for (const spot of session.wilds.all()) {
      const index = map.pieces.findIndex((piece) => piece.id === spot.id)
      const image = pieceImages[index]
      if (image) this.images.set(spot.id, image)
    }
    const anyImage = this.images.values().next().value
    this.rockMarks = anyImage ? new RockMarks(anyImage.scene) : undefined
    this.sync()
  }

  /** On the owner's farm: what the predicted doc says, at the game's time. */
  static fromDoc(session: FarmSession): WildSource {
    const { store, ground } = session
    return {
      stageOf: (spot) => wildNow(store.doc, ground, spot, store.now()).stage,
      hitsOf: (spot) => wildNow(store.doc, ground, spot, store.now()).hits,
      placeOf: (spot) => placeOfWild(store.doc, spot.id),
    }
  }

  /** As a visitor: what the room shows. */
  static fromRoom(view: WildStagesView): WildSource {
    return {
      stageOf: (spot) => {
        const stage = view.wilds?.get(String(spot.id))?.stage
        return stage === undefined ? spot.frame : stage === '' ? null : stage
      },
      placeOf: (spot) => {
        const entry = view.wilds?.get(String(spot.id))
        return entry?.moved ? { u: entry.u, v: entry.v } : null
      },
    }
  }

  /** The image of a wild piece (for its outline, shakes and falls). */
  imageOf(pieceId: number): Phaser.GameObjects.Image | undefined {
    return this.images.get(pieceId)
  }

  /** The frame standing on a wild piece now, or null. */
  stageNow(pieceId: number): string | null {
    const spot = this.session.wilds.get(pieceId)
    return spot ? this.source.stageOf(spot) : null
  }

  /** Brings every wild piece's image up to what stands there now. Cheap: compares one string per piece. */
  sync(): void {
    let cleared = false
    for (const mapSpot of this.session.wilds.all()) {
      const at = this.source.placeOf(mapSpot)
      const spot = placeSpot(mapSpot, at)
      const stage = this.source.stageOf(spot)
      const hits = this.source.hitsOf?.(spot) ?? 0
      const tilled = this.session.ground.terrainOf(spot.u, spot.v) === GROUND_TERRAIN.tilled
      const placeKey = at ? `${at.u},${at.v}` : ''
      const moved = this.shownAt.get(spot.id) !== placeKey && (at !== null || this.shownAt.has(spot.id))
      if (
        !moved &&
        this.shown.has(spot.id) &&
        this.shown.get(spot.id) === stage &&
        this.shownHits.get(spot.id) === hits &&
        this.shownTilled.get(spot.id) === tilled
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
      this.shownTilled.set(spot.id, tilled)
      const image = this.images.get(spot.id)
      if (image && isRockSpot(spot)) this.rockMarks?.update(spot, stage, hits, image, tilled)
      if (this.shown.has(spot.id) && this.shown.get(spot.id) === stage) continue
      // Clear ground on either side of the change moves a footprint.
      if (stage === null || this.shown.get(spot.id) === null) cleared = true
      this.shown.set(spot.id, stage)
      this.show(spot, stage)
    }
    if (cleared) this.reblock()
  }

  /** Puts a piece's image on its new foot, drawn in front of or behind what it now stands beside. */
  private moveImage(spot: WildSpot, at: WildPlace | null): void {
    const image = this.images.get(spot.id)
    const piece = this.map.pieces.find((p) => p.id === spot.id)
    if (!image || !piece) return
    const foot = tileToWorld(spot.position.x, spot.position.y, vec2())
    image.setPosition(foot.x, foot.y)
    image.setDepth(depthOfPiece(pieceAt(piece, at)))
    this.onPlaced(spot.id, vec2(spot.position.x, spot.position.y))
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
    const loop = stage === spot.frame ? PIECE_LOOPS[stage] : undefined
    if (image instanceof Phaser.GameObjects.Sprite) {
      if (loop && image.scene.anims.exists(loop)) image.play({ key: loop, startFrame: 0 })
      else image.stop()
    }
    if (!loop) image.setFrame(stage)
    const found = this.map.pieces.find((p) => p.id === spot.id)
    const piece = found && pieceAt(found, this.source.placeOf(spot))
    const atlas = image.scene.textures.get(PIECES_ATLAS_KEY)
    this.shadows.replace(spot.id, piece ? shadowStampOf(atlas, stage, piece, foot.x, foot.y) : null)
  }

  /** The farm's ground blockers again: the map's, minus the footprints of pieces cleared away. */
  private reblock(): void {
    blockFarmGround(this.map.collision, this.map, (piece) => {
      if (this.shown.get(piece.id) === null) return { cleared: true }
      const mapSpot = this.session.wilds.get(piece.id)
      return { cleared: false, at: mapSpot ? this.source.placeOf(mapSpot) : null }
    })
  }
}
