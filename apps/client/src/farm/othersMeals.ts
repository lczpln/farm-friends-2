import { BODY_DEED, isDish } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { biteSoundOf, MEAL_SHOW } from '../constants/meals'
import { EatenDish } from './EatenDish'
import type { OthersDeeds } from './OthersDeeds'

/** The dish in the hands of whoever else eats, on every map. */
export function showOthersMeals(scene: Phaser.Scene, deeds: OthersDeeds, audio: () => GameAudio): void {
  deeds.begins(BODY_DEED.eat, ({ sessionId, itemId }, loudness) => {
    const figure = deeds.figureOf(sessionId)
    if (!figure || figure.gone || !isDish(itemId)) return
    new EatenDish(
      scene,
      {
        sprite: figure.sprite,
        pointOf: (name) => figure.pointOf(name),
        pointOfCycle: (cycle, index, name) => figure.pointOfCycle(cycle, index, name),
        isEating: () => !figure.gone && figure.isSwinging,
      },
      itemId,
    )
    if (loudness > 0) scene.time.delayedCall(MEAL_SHOW.tossMs, () => audio().play(SOUND.toolTaken, undefined, loudness))
  })
  deeds.changes(BODY_DEED.eat, ({ itemId }, { loudness }) => {
    if (loudness > 0 && isDish(itemId)) audio().play(biteSoundOf(itemId), undefined, loudness)
  })
}
