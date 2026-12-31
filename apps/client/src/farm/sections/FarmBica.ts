import {
  FARM_COMMAND,
  FARM_MSG,
  FARM_REFUSAL,
  PIECE_REACH_TILES,
  REPAIRS,
  SECOND_BICA_ID,
  type BicaRun,
  type GardenId,
} from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { EFFECT } from '../../constants/effects'
import { onRoomMessage } from '../../net/onRoomMessage'
import { bicaView } from '../../village/CarpentrySheet'
import { SITE } from '../WorkSite'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'

/** The bica of each garden: its water on the hour, and its next channel, ordered beside it. */
export class FarmBica {
  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    this.hearTheWater()
    if (scene.session.canWork) this.hearTheOrders()
  }

  /** The owner walks up to the bica and sees what its next step asks for. */
  open(garden: GardenId): void {
    const { map, session, player, walkUp, toast } = this.scene
    const piece = map.pieces.find(
      ({ piece: frame, id }) => frame === 'bica_quebrada' && (id === SECOND_BICA_ID) === (garden === 'second'),
    )
    if (!piece || !session.canWork) return
    const { position } = piece
    const isBeside = Math.hypot(player.position.x - position.x, player.position.y - position.y) <= PIECE_REACH_TILES
    if (isBeside) this.show(garden)
    else if (!walkUp.beside({ position, reach: PIECE_REACH_TILES, gap: SITE.stand }, () => this.show(garden)))
      toast.show('Chegue mais perto da bica.')
  }

  private show(garden: GardenId): void {
    const { session, player, bag, toast, audio } = this.scene
    const refuse = (why: string) => {
      audio.play(SOUND.denied)
      toast.show(why)
    }
    session.reportPosition(player.position, player.facing, false)
    bag.open([
      bicaView(
        session.store.doc,
        garden,
        () => session.store.now(),
        ({ short, level }) => {
          if (Object.values(short).some(Boolean)) return refuse(short.reis ? 'Faltam réis' : 'Faltam materiais')
          const { refusal } = session.run({ type: FARM_COMMAND.bica, garden, level })
          bag.close()
          if (refusal)
            refuse(refusal === FARM_REFUSAL.spotTaken ? 'Libere espaço para a bica' : 'Confira a obra da bica')
        },
      ),
    ])
  }

  /** The water runs down the bica's channel on the hour. */
  private hearTheWater(): void {
    const { scene, farm } = this
    const { audio, groundLayer, effects } = scene
    const stop = onRoomMessage<BicaRun>(scene.room!, FARM_MSG.bica, ({ rows, secondRows }) => {
      if (!farm.isOutdoors || !scene.hasArrived) return
      const repairs = farm.works?.repairs
      if (rows.length > (secondRows?.length ?? 0)) repairs?.playBicaWater('first')
      if (secondRows?.length) repairs?.playBicaWater('second')
      audio.play(SOUND.bica)
      groundLayer.waterRows(rows, (u, v) => effects.playAt(EFFECT.splash, u, v))
    })
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
  }

  private hearTheOrders(): void {
    const { session, hud, audio, toast } = this.scene
    session.on('answered', (command, outcome) => {
      if (command.type !== FARM_COMMAND.bica || outcome.refusal) return
      hud.showChange(-REPAIRS.bica[command.level - 1]!.reis)
      audio.play(SOUND.buy)
    })
    session.on('refused', (_, command) => {
      if (command?.type === FARM_COMMAND.bica) toast.show('Confira o espaço e os materiais da bica')
    })
  }
}
