import { BREJO_SPOT, MAP_ID, marshDoor, type Vec2 } from '@ff2/shared'
import { musicAt } from '../audio/PlaceSoundscape'
import { BREJO_MUSIC, SOUND } from '../constants/audio'
import { CHARACTER_CYCLE, type CharacterCycle } from '../constants/character'
import { FISHING_CYCLES } from '../net/RemoteFarmers'
import { cutThreshold, deckRise, fireflyBank, marshWater } from '../world/brejo/land'
import type { GroundRise } from '../world/bridgeDeck'
import type { LaidMap } from './base/layTiledMap'
import type { PlaceName } from './base/mapTypes'
import type { WaterLook } from './base/OpenAir'
import type { Seat } from './base/takeSeat'
import { TideScene } from './TideScene'

/** The Brejo do Sapo (#877): boards over a marsh that the tide covers, with things to pick and its own fish. */
export class BrejoScene extends TideScene {
  constructor() {
    super('brejo', MAP_ID.brejo, BREJO_SPOT)
  }

  protected override placeName(): PlaceName {
    return { style: 'brejo', name: 'Brejo do Sapo' }
  }

  protected override lay(seat: Seat): LaidMap {
    return { ...super.lay(seat), threshold: marshDoor }
  }

  protected override playPlace(minute: number): void {
    this.audio.playMusic(musicAt(BREJO_MUSIC, minute))
  }

  protected override ownSounds(): readonly string[] {
    return [SOUND.harvest, SOUND.frog]
  }

  protected override waterLook(): WaterLook {
    return { kind: marshWater, extend: cutThreshold(this.groundLayer, true) }
  }

  protected override fireflyBank(): readonly Vec2[] {
    return fireflyBank
  }

  protected override groundRise(): GroundRise {
    return () => deckRise
  }

  protected override cyclesOf(): readonly CharacterCycle[] {
    return [...FISHING_CYCLES, CHARACTER_CYCLE.gather]
  }
}
