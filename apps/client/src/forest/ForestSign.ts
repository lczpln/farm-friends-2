import {
  FOREST_MSG,
  FOREST_RAIN_SKETCH,
  rainSketchUnlocked,
  type ForestRankingReply,
  type GameMap,
  type MapPiece,
  type PlayerDoc,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { FOREST_SIGN_FRAME } from '../constants/forestRanking'
import { FOREST_SIGN_TARGET } from '../constants/interaction'
import type { Interactions } from '../interaction/Interactions'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import { ForestRankingSheet } from '../ui/forest/ForestRankingSheet'
import { OnFirstOpen } from '../ui/window/OnFirstOpen'

/**
 * The forest sign at the Morro's entrance (#321): its "Ver" bubble asks the room for the ranking once the farmer
 * stands by it, and the answer opens the sheet. The server answers from anywhere on the hill; the walk is the feel.
 */
export class ForestSign {
  readonly sheet: OnFirstOpen<ForestRankingSheet>
  /** The sign, or undefined on a map without it. */
  readonly piece: MapPiece | undefined
  private asked = false

  constructor(
    scene: Phaser.Scene,
    private readonly room: Room,
    map: GameMap,
    pieceImages: readonly Phaser.GameObjects.Image[],
    interactions: Interactions,
    corner: () => { right: number; top: number },
    play: (id: string) => void,
    player: PlayerDoc,
  ) {
    this.sheet = new OnFirstOpen(
      () =>
        new ForestRankingSheet(scene, corner, play, {
          unlocked: () => rainSketchUnlocked(player.story.seen),
          seen: () => player.story.seen.includes(FOREST_RAIN_SKETCH),
          finish: () => sendIfOpen(room, FOREST_MSG.finishSketch, {}),
        }),
    )
    const index = map.pieces.findIndex((piece) => piece.piece === FOREST_SIGN_FRAME)
    const sign = map.pieces[index]
    const image = pieceImages[index]
    this.piece = sign
    if (sign && image) interactions.addPiece(sign, image, FOREST_SIGN_TARGET)
    onRoomMessage<ForestRankingReply>(room, FOREST_MSG.ranking, (reply) => {
      if (!this.asked) return
      this.asked = false
      this.sheet.get().open(reply)
    })
  }

  /** Asks for the ranking; the sheet opens on the answer. */
  read(): void {
    this.asked = true
    sendIfOpen(this.room, FOREST_MSG.readRanking, {})
  }
}
