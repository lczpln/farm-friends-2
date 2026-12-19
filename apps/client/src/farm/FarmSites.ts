import { FARM_COMMAND, FARM_PIECE, isNearPiece, isNearWater, type GameMap, type MapPiece, type Vec2 } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { EFFECT, PIECE_SQUASH } from '../constants/effects'
import { WELL_SPLASH, WELL_USE } from '../constants/farm'
import { TOUCH_FEEDBACK } from '../constants/ui'
import type { Player } from '../entities/Player'
import { FISHING_STAND_RINGS_TILES } from '../constants/fishing'
import { fishingStand } from '../fishing/fishingStand'
import type { FishingSpot } from '../fishing/FishingSpot'
import type { GameFeedback } from '../state/GameFeedback'
import type { BagPanel } from '../ui/BagPanel'
import { squashFeel } from '../ui/kit/feel'
import type { FarmSession } from './FarmSession'
import type { SeedCrate } from './SeedCrate'
import type { FarmChest } from './FarmChest'
import type { FarmBagViews } from './bagViews'
import type { ScreenSpace } from './ScreenSpace'
import type { WorkEffects } from './WorkEffects'

export interface FarmSiteParts {
  scene: Phaser.Scene
  map: GameMap
  session: FarmSession
  player: Player
  audio: GameAudio
  feedback: GameFeedback
  effects: WorkEffects
  space: ScreenSpace
  bag: BagPanel
  bagViews: FarmBagViews
  /** The well's picture on the map, which squashes when the can is filled. */
  well: Phaser.GameObjects.Image | undefined
  /** Tia Lurdinha's seed crate by the gate; only on one's own farm. */
  seedCrate: SeedCrate | undefined
  /** The farm's water, including a friend's when visiting. */
  fishing: FishingSpot | undefined
  /** The Baú beside the house (#410); only on one's own farm. */
  chest: () => FarmChest | undefined
  /** Walks the farmer to a ground point (tiles), then calls back. */
  walkTo: (u: number, v: number, onArrival?: () => void) => void
}

/** The places of the farm the farmer goes to and uses: the pond (casting), the well (the can), the shipping box and the seed crate. */
export class FarmSites {
  constructor(private readonly parts: FarmSiteParts) {}

  /** Walks to the bank by the tapped water (tiles) and casts into it. */
  goFishing(tapped: Vec2): void {
    const { map, player, fishing, audio, walkTo } = this.parts
    if (!fishing) return
    const cast = () => {
      if (!isNearWater(map, player.position)) return
      player.face(tapped.x, tapped.y)
      if (fishing.cast(player.position, tapped)) audio.play(SOUND.drawWater)
      else audio.play(SOUND.denied)
    }
    const distance = Math.hypot(tapped.x - player.position.x, tapped.y - player.position.y)
    if (
      !player.isWalkingPath &&
      distance <= Math.max(...FISHING_STAND_RINGS_TILES) &&
      isNearWater(map, player.position)
    ) {
      cast()
      return
    }
    const stand = fishingStand(map, tapped, player.position)
    if (stand) walkTo(stand.x, stand.y, cast)
  }

  /** "Tirar água": the farmer walks to the well's use point, in front of it, and draws there. */
  goToWell(): void {
    if (!this.parts.session.canWork) return
    const well = this.wellPiece()
    if (!well) return
    this.parts.walkTo(well.position.x + WELL_USE.du, well.position.y + WELL_USE.dv, () => this.drawWater())
  }

  /** At the box: the panel opens on what can go in it. */
  openShippingBox(): void {
    if (!this.parts.session.canWork) return
    if (!this.isNear(FARM_PIECE.shippingBox)) return
    this.parts.bag.open(this.parts.bagViews.shipping)
  }

  /** At the Baú: the sheet opens on the Bolsa and the Baú (#410). */
  openChest(): void {
    if (!this.isNear(FARM_PIECE.chest)) return
    this.parts.chest()?.open()
  }

  /** At the seed crate: its sheet opens on the seeds it sells (#135). */
  openSeedCrate(): void {
    if (!this.isNear(FARM_PIECE.seedCrate)) return
    this.parts.seedCrate?.open()
  }

  private wellPiece(): MapPiece | undefined {
    return this.parts.map.pieces.find((piece) => piece.piece === FARM_PIECE.well)
  }

  /** At the well: the server refills the can; the farmer faces the well, it squashes and splashes over the rim. */
  private drawWater(): void {
    const { scene, session, player, audio, feedback, effects, space, well: wellImage } = this.parts
    const well = this.wellPiece()
    if (!well || !this.isNear(FARM_PIECE.well)) return
    if (session.run({ type: FARM_COMMAND.refill }).refusal) {
      audio.play(SOUND.denied)
      return
    }
    const { x, y } = well.position
    player.face(x, y)
    if (wellImage) squashFeel(scene, wellImage, PIECE_SQUASH)
    const toward = WELL_USE.splashToward
    const farmer = player.position
    effects.spray(EFFECT.drop, x + (farmer.x - x) * toward, y + (farmer.y - y) * toward, WELL_USE.rimLift, WELL_SPLASH)
    // Over the farmer's hat, where the harvest stars show: cause and effect together.
    const head = space.farmerOnScreen()
    feedback.emit('canFilled', { screenX: head.x, screenY: head.headTop - TOUCH_FEEDBACK.overHead })
  }

  private isNear(pieceId: string): boolean {
    return isNearPiece(this.parts.map, this.parts.player.position, pieceId)
  }
}
