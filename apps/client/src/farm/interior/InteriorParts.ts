import type { GameMap, UsePlace } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import { LIGHT_MAP_DEPTH } from '../../constants/lighting'
import type { DebugOverlay } from '../../debug/DebugOverlay'
import type { Player } from '../../entities/Player'
import type { ActionBubbles } from '../../interaction/ActionBubbles'
import type { GameFeedback } from '../../state/GameFeedback'
import type { WorldLighting } from '../../world/WorldLighting'
import type { WorldWalker } from '../../world/WorldWalker'
import type { FarmSession } from '../FarmSession'
import type { FarmUi } from '../FarmUi'
import type { OthersDeeds } from '../OthersDeeds'
import type { ScreenSpace } from '../ScreenSpace'
import type { WorkEffects } from '../WorkEffects'

/** A room covers the yard and its weather, below bubbles and HUD. */
export const ROOM_DEPTH = LIGHT_MAP_DEPTH - 1000

/** What the farm hands to its buildings' rooms. */
export interface InteriorParts {
  scene: Phaser.Scene
  room: Room
  session: FarmSession
  yard: GameMap
  yardImages: readonly Phaser.GameObjects.Image[]
  player: Player
  walker: WorldWalker
  bubbles: ActionBubbles
  audio: GameAudio
  lighting: WorldLighting
  overlay: DebugOverlay
  ui: FarmUi
  space: ScreenSpace
  feedback: GameFeedback
  effects: WorkEffects
  /** What the others do in here. */
  deeds: OthersDeeds | undefined
  say: (message: string) => void
  walk: (x: number, y: number, arrive: () => void) => boolean
  walkBeside: (place: UsePlace, use: () => void) => boolean
}
