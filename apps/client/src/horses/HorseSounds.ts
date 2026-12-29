import { GROUND_TERRAIN, type Ground, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { loudnessAt } from '../audio/earshot'
import type { GameAudio } from '../audio/GameAudio'
import { HOOF_SOUND, SOUND } from '../constants/audio'
import { StepDust } from '../farm/StepDust'
import { WorkEffects } from '../farm/WorkEffects'

export interface HorseSoundsParts {
  audio: GameAudio
  terrain: Ground
  /** Where this player stands (tiles). */
  ear: () => Vec2
}

/** What a map's horses sound like, softer the further away: hooves with the dust they raise, and neighs (#888). */
export class HorseSounds {
  /** One for the ride and one for those that come and go by themselves, so each puff is behind its own horse. */
  private readonly ridden: StepDust
  private readonly loose: StepDust

  constructor(
    scene: Phaser.Scene,
    private readonly parts: HorseSoundsParts,
  ) {
    const effects = new WorkEffects(scene)
    this.ridden = new StepDust(parts.terrain, effects)
    this.loose = new StepDust(parts.terrain, effects)
    parts.audio.load([SOUND.neigh, SOUND.horseWhistle, HOOF_SOUND.earth, HOOF_SOUND.grass])
  }

  hoof(at: Vec2, isRidden: boolean): void {
    const { audio, terrain, ear } = this.parts
    const isGrass = terrain.terrainOf(Math.floor(at.x), Math.floor(at.y)) === GROUND_TERRAIN.grass
    const { earth, grass, semitones, gain } = HOOF_SOUND
    const loudness = loudnessAt(at, ear())
    if (loudness > 0) audio.play(isGrass ? grass : earth, semitones, gain * loudness)
    ;(isRidden ? this.ridden : this.loose).puff(at.x, at.y)
  }

  neigh(at: Vec2): void {
    const { audio, ear } = this.parts
    const loudness = loudnessAt(at, ear())
    if (loudness > 0) audio.play(SOUND.neigh, undefined, loudness)
  }
}
