import { GROUND_TERRAIN, type Ground } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import type { Player } from '../entities/Player'
import { StepDust } from './StepDust'
import type { WorkEffects } from './WorkEffects'

export interface FarmerStepsParts {
  player: Player
  ground: Ground
  audio: GameAudio
  effects: WorkEffects
  /** Whether a puddle shows on a cell now. */
  puddleAt: (u: number, v: number) => boolean
  /** Floorboards raise no dust. */
  isDusty: () => boolean
}

/** What the farmer's own steps sound like and raise, by the ground under them: the same on every map. */
export class FarmerSteps {
  private readonly dust: StepDust

  constructor(private readonly parts: FarmerStepsParts) {
    this.dust = new StepDust(parts.ground, parts.effects)
  }

  /** Once a frame, after the walk. The hooves of a horse are the horse's (`horses/HorseSounds`). */
  update(): void {
    const { player, ground, audio, puddleAt, isDusty } = this.parts
    if (!player.stepLanded || player.riding) return
    const { x, y } = player.position
    const u = Math.floor(x)
    const v = Math.floor(y)
    const terrain = ground.terrainOf(u, v)
    if (puddleAt(u, v)) audio.play(SOUND.stepPuddle)
    else audio.play(terrain === GROUND_TERRAIN.grass ? SOUND.stepGrass : SOUND.stepEarth)
    // Over water there are only boards and stones to step on.
    if (isDusty() && terrain !== GROUND_TERRAIN.water) this.dust.puff(x, y)
  }
}
