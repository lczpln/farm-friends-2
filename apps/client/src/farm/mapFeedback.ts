import type { GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { BonusBringer } from '../jar/BonusBringer'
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
import { LevelUpCelebration, type LevelUpGarden } from '../ui/levelUp/LevelUpCelebration'
import { StarReveal } from '../ui/StarReveal'

/** What a map answers a touch with, and the screen it answers on. */
export interface MapFeedback {
  feedback: GameFeedback
  space: ScreenSpace
  levelUp: LevelUpCelebration
  labels: FloatingLabels
  /** Icons flying across the screen (a catch into the Bolsa, coins into the réis). */
  flying: FlyingIcons
}

/** What only some map answers with. */
export interface MapFeedbackExtras {
  /** One of the jar's creatures, bringing what the rested bonus adds to a harvest's XP. */
  bonusBringer?: BonusBringer
  /** The player's own can, in its metal. */
  canIcon?: () => string
  /** The garden gate's sign, which the level-up's "Horta maior" flies to (#140). */
  garden?: () => LevelUpGarden | undefined
}

/** What answers a touch, the same on every map: only the map and the HUD being addressed change. */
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
    extras: { garden, ...feelExtras },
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
    extras: MapFeedbackExtras
  },
): MapFeedback {
  const feedback = new GameFeedback()
  const space = new ScreenSpace(scene, map, () => player.sprite)
  const labels = new FloatingLabels(scene)
  const flying = new FlyingIcons(scene)
  const levelUp = new LevelUpCelebration(scene, {
    now: () => store.now(),
    hud,
    bag,
    audio,
    farmerFeet: () => space.toScreen(player.sprite),
    hopFarmer: (look) => player.hop(look),
    raiseFarmer: (depth) => player.setRaised(depth),
    garden: () => garden?.(),
    isFarmerCovered,
  })
  new FarmFeel(feedback, {
    ...feelExtras,
    flying,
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
  return { feedback, space, levelUp, labels, flying }
}
