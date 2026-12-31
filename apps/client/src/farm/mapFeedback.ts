import type { GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { Box } from '../names/nameBox'
import type { Player } from '../entities/Player'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import type { Toast } from '../ui/kit/Toast'
import { FarmFeel } from './FarmFeel'
import { ScreenSpace } from './ScreenSpace'
import { GameFeedback } from '../state/GameFeedback'
import { BagFullNote } from '../ui/BagFullNote'
import { PaperNote } from '../ui/kit/PaperNote'
import { FloatingLabels } from '../ui/kit/FloatingLabels'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { LevelUpCelebration } from '../ui/levelUp/LevelUpCelebration'
import { StarReveal } from '../ui/StarReveal'

/** What a map answers a touch with, and the screen it answers on. */
export interface MapFeedback {
  feedback: GameFeedback
  space: ScreenSpace
  levelUp: LevelUpCelebration
  labels: FloatingLabels
}

/** The farm's own feedback on any other map. Only the map and the HUD being addressed change. */
export function createMapFeedback(
  scene: Phaser.Scene,
  {
    map,
    player,
    store,
    hud,
    bag,
    toast,
    audio,
    targets,
    isFarmerCovered,
  }: {
    map: GameMap
    player: Player
    store: PlayerStore
    hud: FarmHud
    bag: BagPanel
    toast: Toast
    audio: GameAudio
    /** What hangs over the ground for a finger (world px): what rises from a touch starts clear of it. */
    targets: () => readonly Box[]
    /** A sheet of the map's own lies over the farmer. */
    isFarmerCovered: () => boolean
  },
): MapFeedback {
  const feedback = new GameFeedback()
  const space = new ScreenSpace(scene, map, () => player.sprite)
  const labels = new FloatingLabels(scene)
  const levelUp = new LevelUpCelebration(scene, {
    now: () => store.now(),
    hud,
    bag,
    audio,
    farmerFeet: () => space.toScreen(player.sprite),
    hopFarmer: (look) => player.hop(look),
    raiseFarmer: (depth) => player.setRaised(depth),
    garden: () => undefined,
    isFarmerCovered,
  })
  new FarmFeel(feedback, {
    flying: new FlyingIcons(scene),
    labels,
    stars: new StarReveal(scene),
    levelUp,
    toast,
    hud,
    bag,
    bagFullNote: new BagFullNote(scene),
    toolNote: new PaperNote(scene, true),
    audio,
    screen: () => ({ width: scene.scale.width, height: scene.scale.height }),
    farmer: () => space.farmerOnScreen(),
    payoutFrom: () => space.payoutFrom(),
    targets: () => space.boxesToScreen(targets()),
  })
  return { feedback, space, levelUp, labels }
}
