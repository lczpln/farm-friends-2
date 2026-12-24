import { BicaFlow } from './BicaFlow'
import { repairScaffold } from './repairFinish'
import type { WorkSite } from './WorkSite'
import {
  ESTUFA_SIDES,
  hasWeatherStationSite,
  repairFrame,
  repairOfFrame,
  REPAIRS,
  type GameMap,
  type MapPiece,
  type RepairId,
  type RepairsView,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { REPAIR_TARGET_PREFIX } from '../constants/interaction'
import { REPAIR_ICON, REPAIR_NAME } from '../constants/carpentry'
import type { BubbleCaption } from '../interaction/Interactable'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { RepairNote } from '../ui/repair/RepairNote'
import type { GroundShadows } from '../world/GroundShadows'
import { shadowStampOf } from '../world/PieceLayer'
import { pieceNameOf } from '../world/pieceName'
import { repairCardOf, type RepairReader } from './repairCard'

/** What the repair pieces need from the farm scene. */
export interface RepairPiecesParts {
  estufaCount: () => number
  site: WorkSite | undefined
  map: GameMap
  pieceImages: readonly Phaser.GameObjects.Image[]
  shadows: GroundShadows
  /** The farm's repairs now: the owner's doc, or the room's view for a visitor. */
  view: () => RepairsView
  /** A piece joins the things one taps under its repair's own target. */
  tappable: (piece: MapPiece, image: Phaser.GameObjects.Image, target: string) => void
  /** The ground blocks again (a mended bridge opens its deck). */
  reblock: () => void
  /** Who looks: the owner with their Nível, or a visitor. */
  reader: () => RepairReader
  note: RepairNote
  toScreen: (world: { x: number; y: number }) => ScreenPoint
}

/** One repair piece on the map: its image and the repair it belongs to. */
interface RepairPiece {
  repair: RepairId
  piece: MapPiece
  image: Phaser.GameObjects.Image
}

/**
 * Tio Cedinho's repairs standing on the farm (#272): each broken piece the map carries is drawn at the level the farm
 * reached (broken, or mended once his job is done; the swap's show is #274) and takes taps under `repair:<id>`, whose
 * bubble opens the piece's paper. The owner's doc and a visitor's room view both feed it.
 */
export class RepairPieces {
  private readonly bicaFlow = new BicaFlow()

  get bicaLevel() {
    return this.parts.view().levels.bica ?? 0
  }

  playBicaWater(): void {
    const bica = this.imageOf('bica')
    if (bica) this.bicaFlow.play(bica)
  }

  private readonly pieces: RepairPiece[] = []
  private scaffold?: Phaser.GameObjects.Image
  private previousLevels?: string
  private shownLevels: string | null = null

  constructor(private readonly parts: RepairPiecesParts) {
    parts.map.pieces.forEach((piece, index) => {
      const image = parts.pieceImages[index]
      const repair = image ? repairOfFrame(pieceNameOf(image)) : undefined
      if (!image || !repair) return
      this.pieces.push({ repair, piece, image })
      parts.tappable(piece, image, `${REPAIR_TARGET_PREFIX}${repair}`)
    })
    this.sync()
  }

  /** The repair a tap target names, or undefined. */
  static repairOfTarget(target: string): RepairId | undefined {
    if (!target.startsWith(REPAIR_TARGET_PREFIX)) return undefined
    return target.slice(REPAIR_TARGET_PREFIX.length) as RepairId
  }

  /** The image of a repair's piece (the paper opens over it). */
  imageOf(repair: RepairId): Phaser.GameObjects.Image | undefined {
    return this.pieces.find((candidate) => candidate.repair === repair)?.image
  }

  get site() {
    return this.parts.site
  }

  workingOn(repair: RepairId): boolean {
    return this.parts.view().working === repair
  }

  /** Whether the piece on screen is the mended one: only then may it be moved, never during the work's last show. */
  looksMended(repair: RepairId): boolean {
    const image = this.imageOf(repair)
    return !!image && pieceNameOf(image) === repairFrame(repair, REPAIRS[repair].length)
  }

  /** The piece's bubble: its own icon and its name under it. */
  bubbleOf(repair: RepairId): { caption: BubbleCaption; iconId: string } {
    return { caption: { text: this.parts.site?.caption(repair) ?? REPAIR_NAME[repair] }, iconId: REPAIR_ICON[repair] }
  }

  /** The piece's tag now, or null once it is fully mended (then it offers no bubble, #644). */
  cardOf(repair: RepairId) {
    return repairCardOf(repair, this.parts.view(), this.parts.reader())
  }

  /** Its bubble was chosen: the tag opens over the piece. */
  open(repair: RepairId): void {
    if (this.parts.site?.choose(repair)) return
    const image = this.imageOf(repair)
    const card = this.cardOf(repair)
    if (!image || !card) return
    const top = this.parts.toScreen({ x: image.x, y: image.y - image.displayHeight * image.originY })
    const bottom = this.parts.toScreen({ x: image.x, y: image.y + image.displayHeight * (1 - image.originY) })
    this.parts.note.show(card, top, bottom)
  }

  /** Draws each piece at the farm's level when a level changed; a change after the first look blocks the ground again. */
  sync(): void {
    this.parts.site?.sync(this.pieces)
    const { levels, working } = this.parts.view()
    const active = this.site?.repairInProgress
    const side = ESTUFA_SIDES[(levels.estufa ?? 0) - 1]
    const planted = side ? this.parts.estufaCount() : 0
    const glass = side && planted ? (planted >= side * side ? 'estufa_cheia' : 'estufa_brotos') : undefined
    const expanding = side && working === 'estufa'
    const key = JSON.stringify([levels, active, glass, expanding])
    if (key === this.shownLevels) return
    const first = this.shownLevels === null
    this.shownLevels = key
    this.scaffold?.destroy()
    this.scaffold = undefined
    const atlas = this.parts.pieceImages[0]?.scene.textures.get(PIECES_ATLAS_KEY)
    for (const { repair, piece, image } of this.pieces) {
      let level = levels[repair] ?? 0
      // The empty station site has no broken image. Use the scaffold itself as the tap target.
      if (repair === 'estacao' && active?.repair === repair && active.level === 1) {
        const frame = repairScaffold(active)
        image.setFrame(frame).setName(frame).setVisible(true)
        if (atlas) this.parts.shadows.replace(piece.id, shadowStampOf(atlas, frame, piece, image.x, image.y))
        continue
      }
      if (active?.repair === repair) {
        level = active.level - 1
        this.scaffold = image.scene.add
          .image(image.x, image.y, PIECES_ATLAS_KEY, repairScaffold(active))
          .setDepth(image.depth + 0.1)
      }
      if (repair === 'estufa' && expanding && !active) {
        const scaffold = image.scene.add.image(image.x, image.y, PIECES_ATLAS_KEY, 'andaime_3x3')
        this.scaffold = scaffold
          .setDepth(image.depth + 0.1)
          .setScale(0.7)
          .setAlpha(0.55)
          .setCrop(0, 0, scaffold.width, Math.floor(scaffold.height / 3))
      }
      if (repair === 'estacao') {
        if (level === 0) {
          image.setVisible(false)
          this.parts.shadows.replace(piece.id, null)
          continue
        }
        if (!image.visible) {
          image.setVisible(true)
          if (atlas)
            this.parts.shadows.replace(piece.id, shadowStampOf(atlas, pieceNameOf(image), piece, image.x, image.y))
        }
      }
      const frame = repair === 'estufa' && level > 0 && glass ? glass : repairFrame(repair, level)
      if (!frame || frame === pieceNameOf(image)) continue
      image.setFrame(frame).setName(frame)
      if (atlas) this.parts.shadows.replace(piece.id, shadowStampOf(atlas, frame, piece, image.x, image.y))
    }
    const blockers = JSON.stringify([levels, hasWeatherStationSite({ levels, working })])
    if (!first && this.previousLevels !== blockers) this.parts.reblock()
    this.previousLevels = blockers
  }
}
