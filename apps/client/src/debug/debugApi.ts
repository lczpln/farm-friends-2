import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { FarmScene } from '../scenes/FarmScene'
import { DEBUG_ENABLED, PERF_ENABLED } from './debugFlags'
import { PerfProbe, type PerfStats } from './PerfProbe'

interface ScreenPoint {
  x: number
  y: number
}

/** What scripted checks (Playwright smoke and perf walk) can read and do. */
export interface DebugApi {
  ready: true
  position(): { u: number; v: number }
  facing(): string
  isWalking(): boolean
  walkTo(u: number, v: number): boolean
  /** Where a ground point (tiles) is on the page, in CSS px, for real clicks. */
  tileToPage(u: number, v: number): ScreenPoint
  /** Where the open action bubbles are on the page, in CSS px. */
  bubblesOnPage(): ScreenPoint[]
  lastAction(): { target: string; action: string } | null
  cameraScroll(): ScreenPoint
  perfReset(): void
  perfStats(): PerfStats | null
}

declare global {
  interface Window {
    __ff2?: DebugApi
  }
}

let probe: PerfProbe | undefined

export function exposeDebugApi(game: Phaser.Game, scene: FarmScene, player: Player, bubbles: ActionBubbles): void {
  if (!DEBUG_ENABLED) return
  if (PERF_ENABLED && !probe) probe = new PerfProbe(game)
  const worldToPage = (worldX: number, worldY: number): ScreenPoint => {
    const camera = scene.cameras.main
    const canvas = game.canvas.getBoundingClientRect()
    const cssPerArtPixel = canvas.width / game.scale.width
    return {
      x: canvas.left + (worldX - camera.worldView.x) * cssPerArtPixel,
      y: canvas.top + (worldY - camera.worldView.y) * cssPerArtPixel,
    }
  }
  window.__ff2 = {
    ready: true,
    position: () => ({ u: player.position.x, v: player.position.y }),
    facing: () => player.facing,
    isWalking: () => player.isWalkingPath,
    walkTo: (u, v) => scene.walkTo(u, v),
    tileToPage: (u, v) => {
      const world = tileToWorld(u, v, vec2())
      return worldToPage(world.x, world.y)
    },
    bubblesOnPage: () => bubbles.bubbleCentres().map((centre) => worldToPage(centre.x, centre.y)),
    lastAction: () => (scene.lastAction ? { target: scene.lastAction.target, action: scene.lastAction.action } : null),
    cameraScroll: () => ({ x: scene.cameras.main.scrollX, y: scene.cameras.main.scrollY }),
    perfReset: () => probe?.reset(),
    perfStats: () => probe?.stats() ?? null,
  }
}
