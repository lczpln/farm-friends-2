import { energyAt } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { Interactions } from '../interaction/Interactions'
import type { Box } from '../names/nameBox'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { WorldWalker } from '../world/WorldWalker'
import { ChorePins } from './ChorePins'
import { ChoreTaps } from './ChoreTaps'
import { FarmerChores, NO_PLOTS, type ChoreClearing, type ChorePlots, type ChoreRide } from './FarmerChores'
import { NOTHING_OVERHEAD, type Overhead } from './pinPose'

/** The ground he works on a map: the plots marked there. */
export interface WorkedGround {
  readonly plots: ChorePlots
  /** What the marked plots not worked yet will take of his energy. */
  markedEnergy(): number
  /** A finger is marking plots now. */
  isPainting(): boolean
}

export interface SceneChoresParts {
  clearing: ChoreClearing
  /** None where there is only stone (the mine). */
  ground?: WorkedGround
  interactions: Interactions
  bubbles: ActionBubbles
  walker: WorldWalker
  player: Player
  store: PlayerStore
  audio: GameAudio
  feedback: GameFeedback
  /** The other players, whose names keep off the numbers. */
  others: RemoteFarmers | undefined
  /** He gets up from where he sits before he goes anywhere. */
  getUp?: () => void
  /** The flames of the map's torches (`torchFlames`): no number hides one, or seems to mean it. */
  flames?: readonly Box[]
  /** What else hangs over the ground now: the numbers keep off it. */
  overhead?: () => Overhead
  /** The map's horses, on those one comes to riding (`horses/SceneHorses`). */
  horses?: ChoreRide
}

/**
 * The farmer's queue on a map (Lucas 2026-12-25): what he was told (`FarmerChores`), the numbers
 * over it (`ChorePins`) and what taps mean to it (`ChoreTaps`). Every map with things to clear makes one.
 */
export class SceneChores {
  readonly chores: FarmerChores
  readonly taps: ChoreTaps
  readonly pins: ChorePins

  constructor(
    scene: Phaser.Scene,
    private readonly parts: SceneChoresParts,
  ) {
    const { clearing, ground, interactions, bubbles, walker, player, store, audio, feedback } = parts
    this.pins = new ChorePins({
      scene,
      audio,
      imageOf: (pieceId) => interactions.imageOf(pieceId),
      tappable: () => interactions.images,
      flames: parts.flames ?? [],
      overhead: () => parts.overhead?.() ?? NOTHING_OVERHEAD,
      isPainting: () => ground?.isPainting() ?? false,
    })
    parts.others?.keepNamesOff(this.pins)
    this.chores = new FarmerChores({
      clearing,
      plots: ground?.plots ?? NO_PLOTS,
      numbers: this.pins,
      feedback,
      walkBeside: (place, use, viewFollows) => walker.walkBeside(place, use, viewFollows),
      isOnErrand: () => walker.isOnErrand,
      walkLeft: () => player.walkLeft,
      halt: () => {
        parts.getUp?.()
        walker.halt()
      },
      energy: () => energyAt(store.doc.energy, store.now()),
      markedEnergy: () => ground?.markedEnergy() ?? 0,
      ride: parts.horses,
      placeOf: (pieceId) => interactions.onPiece(pieceId)?.tile,
    })
    this.taps = new ChoreTaps({ chores: this.chores, pins: this.pins, interactions, bubbles, audio })
  }

  /** What hangs over the ground for a finger now: the numbers and the open bubbles (world px). */
  get targets(): Box[] {
    return [...this.pins.covers, ...this.parts.bubbles.covers]
  }

  /**
   * Once a frame, after his work moved on and before the walk does, so he sets off to the next thing in the very frame
   * he is done with the last. `paused` while the map cannot be played.
   */
  update(paused = false): void {
    if (!paused) this.chores.update()
    this.taps.update()
  }
}
