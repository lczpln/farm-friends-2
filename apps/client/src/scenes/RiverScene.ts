import {
  expectsShoal,
  MAP_ID,
  RIVER_NAME,
  RIVER_SPAWN,
  RIVER_SPOT,
  RIVER_WITNESS,
  type HorseGround,
  type Vec2,
} from '@ff2/shared'
import { musicAt } from '../audio/PlaceSoundscape'
import { RIVER_MUSIC, SOUND } from '../constants/audio'
import { BRIDGE_PIECES } from '../constants/depth'
import { sendIfOpen } from '../net/sendIfOpen'
import { HomePin } from '../trail/HomePin'
import { cutThreshold } from '../world/brejo/land'
import { showPandoraShoal } from '../world/PandoraShoal'
import type { PlaceName } from './base/mapTypes'
import type { WaterLook } from './base/OpenAir'
import type { Seat } from './base/takeSeat'
import { TideScene } from './TideScene'

/**
 * The Rio da estrada (#275): the public river past the farm's repaired bridge. Everyone on it walks and fishes side by
 * side, on the player's own doc at the public spot. The way back over the bridge leads home, and at low tide stones
 * lead to the Brejo do Sapo.
 */
export class RiverScene extends TideScene {
  constructor() {
    super('rio', MAP_ID.river, RIVER_SPOT)
  }

  protected override placeName(): PlaceName {
    return { style: 'river', name: RIVER_NAME }
  }

  protected override playPlace(minute: number): void {
    this.audio.playMusic(musicAt(RIVER_MUSIC, minute))
  }

  protected override waterLook(): WaterLook {
    return { extend: cutThreshold(this.groundLayer) }
  }

  /** The map's own collision opens over the stones with the tide (TidalPath); a horse stays on the banks. */
  protected override horseGround(): () => HorseGround {
    const banks = this.map.collision
    return () => ({ grid: banks })
  }

  protected override furnish(seat: Seat): void {
    const home = this.map.doors.find((door) => door.targetMap === MAP_ID.farm)
    const bridge = this.pieceImages[this.map.pieces.findIndex((piece) => BRIDGE_PIECES.has(piece.piece))]
    if (home && bridge) this.interactions.addGate(home, bridge)
    if (home) this.pins.add(HomePin, this.footOf(home))
    super.furnish(seat)
  }

  /** The river goes on past the map's far edges. */
  protected override isOffMap(tile: Vec2): boolean {
    return tile.x < 1 || tile.y < 1
  }

  protected override arrived(seat: Seat): void {
    super.arrived(seat)
    const bridge = this.map.spawns.get(RIVER_SPAWN.fromFarm)
    if (!bridge || !expectsShoal(this.store.doc, bridge)) return
    this.audio.load([SOUND.cat])
    showPandoraShoal(this, bridge, this.audio, () => {
      if (!this.isSheetOpen && !this.leaving) sendIfOpen(seat.room, RIVER_WITNESS)
    })
  }
}
