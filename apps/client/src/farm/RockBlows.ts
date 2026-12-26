import type { Vec2, WildSpot } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { OTHERS_LOOT_FEEL, ROCK_BREAK_FEEL, ROCK_HIT_FEEL } from '../constants/wilds'
import type { Player } from '../entities/Player'
import type { Blow } from './TreeChop'
import type { WildEffects } from './WildEffects'

/** A rock as a blow of the pickaxe finds it. */
export interface StruckRock {
  spot: WildSpot
  /** The frame that stood there. */
  frame: string
  image: Phaser.GameObjects.Image | undefined
  /** This blow broke it. */
  isBroken: boolean
}

/**
 * A blow of the pickaxe as it is seen and heard, the same on the farm and in the mine (Lucas 2026-12-18), for who
 * strikes it and for who is near (Lucas 2026-12-26).
 */
export class RockBlows {
  constructor(
    private readonly look: WildEffects,
    private readonly audio: GameAudio,
    private readonly player: Player,
  ) {}

  /** The pickaxe bites; without a `blow` it is this player's. Blows in a row of one's own climb a scale. */
  strike({ spot, frame, image, isBroken }: StruckRock, blow: Blow = this.ownBlow): void {
    if (blow.isOwn) {
      this.audio.playInRow(SOUND.pickaxe)
      this.player.holdPose(ROCK_HIT_FEEL.holdMs)
    } else this.play(SOUND.pickaxe, blow)
    if (isBroken) {
      this.play(SOUND.rockBreaks, blow)
      this.look.rockBursts(frame, spot, blow)
    } else if (image) this.look.rockHit(image, spot, blow)
  }

  /**
   * Another player broke it: once it has burst its stones come out, and `taken` gets where each lies (world px) and its
   * scale. A plain rock always shows this many: how much they got is theirs to know.
   */
  stonesGoTo(spot: WildSpot, { foot }: Blow, taken: (at: Vec2, scale: number) => void): void {
    this.look.afterBurst(() =>
      this.look.rockStones(spot, foot, OTHERS_LOOT_FEEL.stones, (at) => taken(at, ROCK_BREAK_FEEL.stoneScale)),
    )
  }

  private get ownBlow(): Blow {
    return { foot: this.player.position, isOwn: true, loudness: 1 }
  }

  private play(sound: string, { loudness }: Blow): void {
    if (loudness > 0) this.audio.play(sound, undefined, loudness)
  }
}
