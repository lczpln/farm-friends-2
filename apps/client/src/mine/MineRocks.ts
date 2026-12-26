import {
  isMineRockBroken,
  mineHitsLeft,
  mineHitsToday,
  vec2,
  type MapPiece,
  type MineRock,
  type PlayerDoc,
  type WildSpot,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { MINE_ROCK_FRAME, MINE_ROCK_PIECE_FIRST_ID } from '../constants/mine'
import { RockMarks } from '../farm/RockMarks'
import type { GroundShadows } from '../world/GroundShadows'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'
import { OreGlint } from './OreGlint'

/** One rock of the day on screen. */
interface ShownRock {
  rock: MineRock
  spot: WildSpot
  piece: MapPiece
  image: Phaser.GameObjects.Image
  /** The blink over its vein, for an ore rock (none on plain stone). */
  glint: OreGlint | undefined
  /** What the screen shows now: the blows struck today (null until first synced). */
  hits: number | null
  /** Whether the screen shows it broken. */
  broken: boolean
}

/** What else follows the rocks that come and go: their taps. */
export interface MineRockHooks {
  /** A standing rock takes taps. */
  standing: (piece: MapPiece, image: Phaser.GameObjects.Image) => void
  /** A rock is broken for this player, or gone (a new mine day): it takes no more taps. */
  gone: (pieceId: number) => void
}

/**
 * The day's rocks of a floor on screen (#181): the same rocks for everyone (the room's), each shown as this player's
 * doc has it: standing, cracked once half its blows are struck, or gravel once they broke it today (until 05:00, when
 * the room draws new rocks). Reuses the farm's rock marks (crack, gravel).
 */
export class MineRocks {
  private readonly shown = new Map<number, ShownRock>()
  private readonly marks: RockMarks

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly shadows: GroundShadows,
    private readonly floor: number,
    private readonly hooks: MineRockHooks,
  ) {
    this.marks = new RockMarks(scene)
  }

  /** The room's rocks now: new rocks stand up, rocks no longer on the floor go (the 05:00 draw). */
  set(rocks: readonly MineRock[]): void {
    const keep = new Set<number>()
    for (const rock of rocks) {
      const shown = this.shown.get(rock.id)
      if (shown && sameRock(shown.rock, rock)) {
        keep.add(rock.id)
        continue
      }
      if (shown) this.drop(rock.id)
      this.add(rock)
      keep.add(rock.id)
    }
    for (const id of [...this.shown.keys()]) if (!keep.has(id)) this.drop(id)
  }

  /** Brings every rock to what the doc says this player struck today. */
  sync(doc: PlayerDoc, now: number): void {
    for (const shown of this.shown.values()) {
      const hits = mineHitsToday(doc.mine, this.floor, shown.rock.id, now)
      if (hits === shown.hits) continue
      const wasBroken = shown.broken
      const broken = isMineRockBroken(doc, this.floor, shown.rock, now)
      const toBreak = hits + mineHitsLeft(doc, this.floor, shown.rock, now)
      shown.hits = hits
      shown.broken = broken
      shown.image.setVisible(!broken)
      shown.glint?.setVisible(!broken)
      const atlas = this.scene.textures.get(PIECES_ATLAS_KEY)
      const { image, piece, spot } = shown
      this.shadows.replace(piece.id, broken ? null : shadowStampOf(atlas, spot.frame, piece, image.x, image.y))
      this.marks.updateCrack(spot, broken ? null : spot.frame, hits, image, toBreak)
      if (broken) this.marks.showRubble(spot.id, spot.position)
      else this.marks.clearRubble(spot.id)
      if (broken && !wasBroken) this.hooks.gone(piece.id)
      if (!broken && wasBroken) this.hooks.standing(piece, image)
    }
  }

  /** The rocks of the floor (broken ones too). */
  all(): MineRock[] {
    return [...this.shown.values()].map((shown) => shown.rock)
  }

  rockOf(rockId: number): MineRock | undefined {
    return this.shown.get(rockId)?.rock
  }

  /** The rock a tapped piece shows. */
  rockOfPiece(pieceId: number): MineRock | undefined {
    return this.rockOf(pieceId - MINE_ROCK_PIECE_FIRST_ID)
  }

  spotOf(rockId: number): WildSpot | undefined {
    return this.shown.get(rockId)?.spot
  }

  imageOf(rockId: number): Phaser.GameObjects.Image | undefined {
    return this.shown.get(rockId)?.image
  }

  private add(rock: MineRock): void {
    const frame = MINE_ROCK_FRAME[rock.size][rock.ore]
    const position = vec2(rock.x, rock.y)
    const piece: MapPiece = { id: MINE_ROCK_PIECE_FIRST_ID + rock.id, piece: frame, position, footprint: [] }
    const spot: WildSpot = { id: piece.id, frame, position, u: Math.floor(rock.x), v: Math.floor(rock.y) }
    const image = addPieceImage(this.scene, piece)
    const glint = OreGlint.over(this.scene, rock, image)
    this.shown.set(rock.id, { rock, spot, piece, image, glint, hits: null, broken: false })
    this.hooks.standing(piece, image)
  }

  private drop(rockId: number): void {
    const shown = this.shown.get(rockId)
    if (!shown) return
    this.shown.delete(rockId)
    this.hooks.gone(shown.piece.id)
    this.shadows.replace(shown.piece.id, null)
    this.marks.clearCrack(shown.piece.id)
    this.marks.clearRubble(shown.piece.id)
    shown.image.destroy()
    shown.glint?.destroy()
  }
}

function sameRock(a: MineRock, b: MineRock): boolean {
  return a.ore === b.ore && a.size === b.size && a.x === b.x && a.y === b.y
}
