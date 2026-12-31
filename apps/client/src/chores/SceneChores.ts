import { energyAt } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { Player } from '../entities/Player'
import { ACTION } from '../constants/interaction'
import { isWildAction } from '../constants/wilds'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction } from '../interaction/Interactable'
import type { Box } from '../names/nameBox'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { WorldWalker } from '../world/WorldWalker'
import { ChorePins } from './ChorePins'
import { ChoreTaps, type ChoreThings } from './ChoreTaps'
import {
  FarmerChores,
  NO_CLEARING,
  NO_PLOTS,
  type ChoreClearing,
  type ChorePlots,
  type ChoreRide,
} from './FarmerChores'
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
  /** None where nothing stands to be cleared. */
  clearing?: ChoreClearing
  /** None where there is only stone (the mine). */
  ground?: WorkedGround
  things: ChoreThings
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
 * over it (`ChorePins`) and what taps mean to it (`ChoreTaps`). Every map with things to clear makes one, and
 * `everyMapQueue.test.ts` fails on a map that clears them any other way.
 */
export class SceneChores {
  readonly chores: FarmerChores
  readonly taps: ChoreTaps
  readonly pins: ChorePins

  constructor(
    scene: Phaser.Scene,
    private readonly parts: SceneChoresParts,
  ) {
    const { clearing, ground, things, bubbles, walker, player, store, audio, feedback } = parts
    this.pins = new ChorePins({
      scene,
      audio,
      imageOf: (pieceId) => things.imageOf(pieceId),
      tappable: () => things.images,
      flames: parts.flames ?? [],
      overhead: () => parts.overhead?.() ?? NOTHING_OVERHEAD,
      isPainting: () => ground?.isPainting() ?? false,
    })
    parts.others?.keepNamesOff(this.pins)
    this.chores = new FarmerChores({
      clearing: clearing ?? NO_CLEARING,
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
      placeOf: (pieceId) => things.onPiece(pieceId)?.tile,
    })
    this.taps = new ChoreTaps({ chores: this.chores, pins: this.pins, things, bubbles, audio })
  }

  /**
   * Takes what was chosen in the bubbles when it is the queue's: a thing to clear (he goes at once, or after what he was
   * told before, and the view stays where the player taps), or the X that takes one out.
   */
  choose({ action, pieceId, choreId }: ChosenAction): boolean {
    if (action === ACTION.dropChore) this.taps.drop(choreId)
    else if (isWildAction(action) && pieceId !== undefined) {
      this.parts.walker.stopFollowing()
      this.chores.addWild(pieceId, action)
    } else return false
    return true
  }

  /** Whether anything on this map can be cleared at all. */
  get clearsThings(): boolean {
    return this.parts.clearing !== undefined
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
