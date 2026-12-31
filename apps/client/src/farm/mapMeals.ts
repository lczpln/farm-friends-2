import type { GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { MEAL_SOUNDS } from '../constants/meals'
import type { Player } from '../entities/Player'
import type { SceneHorses } from '../horses/SceneHorses'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import { FloatingLabels } from '../ui/kit/FloatingLabels'
import type { Toast } from '../ui/kit/Toast'
import type { WorldWalker } from '../world/WorldWalker'
import { MealTime } from './MealTime'
import { ScreenSpace } from './ScreenSpace'
import type { Swallow } from './swallow'

export interface MapMealsParts {
  scene: Phaser.Scene
  map: GameMap
  swallow: Swallow
  store: PlayerStore
  player: Player
  walker: WorldWalker
  audio: GameAudio
  hud: FarmHud
  bag: BagPanel
  toast: Toast
  /** None where no horse comes. */
  horses?: SceneHorses
  /** Something of the map's own has the farmer or the screen now. */
  isBusy?: () => boolean
  putWorkDown?: () => void
  /** He gets up from where he sits. */
  standUp?: () => void
}

/** Eating on a map (Lucas 2026-12-29: anywhere). `scenes/base/MapScene` makes it and gives the Bolsa its `eat`. */
export function mapMeals(parts: MapMealsParts): MealTime {
  const { scene, map, swallow, store, player, walker, audio, hud, bag, toast, horses } = parts
  const space = new ScreenSpace(scene, map, () => player.sprite)
  audio.load(MEAL_SOUNDS)
  return new MealTime({
    scene,
    swallow,
    store,
    player,
    walker,
    ui: { audio, hud, bag, toast, labels: new FloatingLabels(scene) },
    toScreen: (world) => space.toScreen(world),
    canShow: () => !player.isMounting && !parts.isBusy?.(),
    onTheirFeet: (run) => {
      parts.standUp?.()
      if (horses) horses.offSaddle(run)
      else run()
    },
    putWorkDown: () => parts.putWorkDown?.(),
  })
}
