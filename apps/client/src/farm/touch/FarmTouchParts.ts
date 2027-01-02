import type { Room } from '@colyseus/sdk'
import type { GameMap, UsePlace } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import type { FarmerChores } from '../../chores/FarmerChores'
import type { Player } from '../../entities/Player'
import type { FishingSpot } from '../../fishing/FishingSpot'
import type { RodInHand } from '../../fishing/RodInHand'
import type { SceneHorses } from '../../horses/SceneHorses'
import type { CameraPan } from '../../input/CameraPan'
import type { ActionBubbles } from '../../interaction/ActionBubbles'
import type { Interactable } from '../../interaction/Interactable'
import type { Interactions } from '../../interaction/Interactions'
import type { SoilPainter } from '../../interaction/SoilPainter'
import type { PorchJar } from '../../jar/PorchJar'
import type { GameFeedback } from '../../state/GameFeedback'
import type { PlayerStore } from '../../state/PlayerStore'
import type { BagPanel } from '../../ui/BagPanel'
import type { EnergyCostTag } from '../../ui/EnergyCostTag'
import type { FarmHud } from '../../ui/FarmHud'
import type { ToolChip } from '../../ui/hud/ToolChip'
import type { Toast } from '../../ui/kit/Toast'
import type { WorkQueue } from '../../work/WorkQueue'
import type { WorldWalker } from '../../world/WorldWalker'
import type { AreaControl } from '../AreaControl'
import type { ChestGrowth } from '../ChestGrowth'
import type { CropLayer } from '../CropLayer'
import type { FarmInterior } from '../interior/FarmInterior'
import type { FarmMailbox } from '../FarmMailbox'
import type { FarmPlots } from '../FarmPlots'
import type { FarmSession } from '../FarmSession'
import type { FarmSites } from '../FarmSites'
import type { FarmThefts } from '../FarmThefts'
import type { FarmWilds } from '../FarmWilds'
import type { FarmWorkFlow } from '../FarmWorkFlow'
import type { GardenGate } from '../GardenGate'
import type { LuckErrands } from '../LuckErrands'
import type { Monjolo } from '../Monjolo'
import type { Nursery } from '../Nursery'
import type { Oven } from '../Oven'
import type { RepairPieces } from '../RepairPieces'
import type { TheftErrands } from '../TheftErrands'
import type { Workbench } from '../Workbench'
import type { FarmFence } from '../fence/FarmFence'

type Over = readonly Phaser.GameObjects.GameObject[]

/** What the farm hands to everything that answers a touch on it. */
export interface FarmTouchParts {
  interior?: FarmInterior
  scene: Phaser.Scene
  map: GameMap
  session: FarmSession
  room: Room
  store: PlayerStore
  player: Player
  audio: GameAudio
  feedback: GameFeedback
  /** The owner's plots; a visitor only walks. */
  plots: FarmPlots | undefined
  crops: CropLayer
  interactions: Interactions
  bubbles: ActionBubbles
  painter: SoilPainter
  work: WorkQueue
  walker: WorldWalker
  pan: CameraPan
  /** What the farmer was told to do. */
  chores: FarmerChores
  fishing: FishingSpot | undefined
  /** The rod between casts. */
  rod: RodInHand
  sites: FarmSites
  workFlow: FarmWorkFlow
  chip: ToolChip
  costTag: EnergyCostTag
  hud: FarmHud
  /** A tap there is for the interface, not for the ground. */
  startsOnUi: (over: Over) => boolean
  bag: BagPanel
  toast: Toast
  /** The garden gate's sign and its show (#139). */
  gardenGate: (pieceId?: number) => GardenGate | undefined
  /** The Baú's next step, paid beside it (#409). */
  chestGrowth: () => ChestGrowth | undefined
  /** The owner's mailbox and its letters (#289). */
  mailbox: () => FarmMailbox | undefined
  /** The jar on the porch and what it says (#206). */
  jar: () => PorchJar | undefined
  /** Tio Cedinho's broken pieces on the farm (#272). */
  repairs: () => RepairPieces | undefined
  /** Thefts between friends (#191): the bars, the owner's catch. */
  thefts: () => FarmThefts | undefined
  /** What grows on the grass, as it stands on screen. */
  wilds: FarmWilds
  /** What a visitor was told to take; none on one's own farm. */
  theftErrands: TheftErrands | undefined
  /** The good luck powder a visitor throws; none on one's own farm. */
  luckErrands: LuckErrands | undefined
  /** The work area of the hoe and the can (#401): its pick and its outline. */
  area: () => AreaControl | undefined
  nameDog: () => void
  /** Opens the bubbles of something, as a tap on it does on any map. */
  showBubbles: (target: Interactable) => void
  monjolo: () => Monjolo | undefined
  nursery: () => Nursery | undefined
  oven: () => Oven | undefined
  bench: () => Workbench | undefined
  /** The decoration fence: laid with the stack in hand, stored by its bubbles. */
  fence: () => FarmFence | undefined
  move: (pieceId: number) => void
  storeDecoration: (pieceId: number) => void
  decorate: (id: number) => void
  /** The world cannot be played now, e.g. while editing or reconnecting. */
  playBlocked: () => boolean
  /** Walks the farmer to the nearest place beside something, then uses it. */
  walkBeside: (place: UsePlace, use: () => void) => boolean
  /** The horses in the yard, and the player's own ride (#888). */
  horses: SceneHorses
}
