import { energyAt, tileKey, tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { BAKED_CHARACTER_PREFIX, CHARACTER_KEY_PREFIX } from '../constants/character'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { FarmScene } from '../scenes/FarmScene'
import { DEBUG_ENABLED, PERF_ENABLED } from './debugFlags'
import { BYTES_PER_MB, PerfProbe, type PerfStats } from './PerfProbe'

import { worldToPage as pageOfWorld, type ScreenPoint } from './worldDebugApi'

/** What scripted checks (Playwright smoke and perf walk) can read and do. */
export interface DebugApi {
  ready: true
  position(): { u: number; v: number }
  facing(): string
  isWalking(): boolean
  /** The animation the farmer's sprite plays (`<cycle>-<facing>`), or null before the look is baked. */
  animation(): string | null
  /** Footsteps landed so far (each plays a step sound and puffs dust). */
  steps(): number
  /** The keys of the work effects on show now (dust, drops in flight, a splash). */
  workEffects(): string[]
  walkTo(u: number, v: number): boolean
  /** Where a ground point (tiles) is on the page, in CSS px, for real clicks. */
  tileToPage(u: number, v: number): ScreenPoint
  /** Where the open action bubbles are on the page, in CSS px. */
  bubblesOnPage(): ScreenPoint[]
  lastAction(): { target: string; action: string } | null
  /** The ground at a cell: its terrain (undefined on a border) and whether it is watered. */
  soil(u: number, v: number): { terrain: string | null; wet: boolean }
  /** Cells marked for work, not yet done. */
  pendingWork(): number
  /** The action held as a tool ("Na mão"), or null. */
  toolInHand(): string | null
  /** Where the "Pronto" button is on the page, or null when the strip is hidden. */
  doneButtonOnPage(): ScreenPoint | null
  /** What each open bubble does (action, and the seed and count on the planting arc). */
  bubbleOptions(): { action: string; seedId?: string; count?: number }[]
  /** The player doc's numbers (the prediction of the server's doc). */
  player(): {
    energy: number
    maxEnergy: number
    reis: number
    level: number
    xp: number
    canCharges: number
    inventory: { itemId: string; quality: number; qty: number }[]
    /** What waits in the shipping box for the midnight collection. */
    shipping: { itemId: string; quality: number; qty: number }[]
  }
  /** The doc's record of a cell (null when untouched). */
  /** A plot as the doc has it, and whether its crop shows thirst (a drop over it). */
  tile(
    u: number,
    v: number,
  ): { tilled: boolean; wet: boolean; crop: string | null; ripe: boolean; thirsty: boolean } | null
  bagButtonOnPage(): ScreenPoint
  /** The cells the open panel shows (bag, seed tab or shipping box), in order. */
  bagStacks(): { itemId: string; quality: number; qty: number; label: string }[]
  /** The notice shown under the top bar, or null. */
  noticeText(): string | null
  /** The notice's paper on the game's screen (game px), or null. */
  noticeBounds(): { left: number; right: number; top: number; bottom: number } | null
  /** The game's screen size (game px). */
  screenSize(): { width: number; height: number }
  /** The open panel's tab index, -1 when closed. */
  bagTab(): number
  bagCellOnPage(index: number): ScreenPoint | null
  bagTabOnPage(index: number): ScreenPoint | null
  /** The energy cost shown over the finger, or null when hidden. */
  energyTagCost(): number | null
  /** How the farm room's connection stands: 'up', 'reconnecting' or 'replaced'. */
  connectionState(): string
  /** Where "Jogar aqui" is on the page when the farm was opened in another tab, or null. */
  takeOverButtonOnPage(): ScreenPoint | null
  /** The other players drawn in the farm room. */
  otherFarmers(): number
  /** Farm commands sent and not yet answered by the server. */
  pendingCommands(): number
  cameraScroll(): ScreenPoint
  /** Where the farmer's pin is on the page while the farmer is off the screen, or null. */
  farmerPinOnPage(): ScreenPoint | null
  perfReset(): void
  perfStats(): PerfStats | null
  /**
   * Fishing: its state, the farm's biome, the water nearest the farmer and a bank to stand on for it (tiles, null on a
   * farm without water), and ms until the ring's target (fight only).
   */
  fishing(): {
    state: string
    biome: string
    water: { u: number; v: number } | null
    bank: { u: number; v: number } | null
    msToTarget: number | null
    catchText: string | null
  }
  /** Video memory of every loaded texture (RGBA, MB) and character sheet / baked paperdoll counts. */
  textureMemory(): { mb: number; characterSheets: number; bakedPaperdolls: number }
}

declare global {
  interface Window {
    __ff2?: DebugApi
  }
}

let probe: PerfProbe | undefined

const BYTES_PER_PIXEL = 4
function textureMemory(game: Phaser.Game): { mb: number; characterSheets: number; bakedPaperdolls: number } {
  let bytes = 0
  let characterSheets = 0
  let bakedPaperdolls = 0
  for (const key of game.textures.getTextureKeys()) {
    const texture = game.textures.get(key)
    for (const source of texture.source) bytes += source.width * source.height * BYTES_PER_PIXEL
    if (key.startsWith(CHARACTER_KEY_PREFIX)) characterSheets++
    if (key.startsWith(BAKED_CHARACTER_PREFIX)) bakedPaperdolls++
  }
  return { mb: bytes / BYTES_PER_MB, characterSheets, bakedPaperdolls }
}

export function exposeDebugApi(game: Phaser.Game, scene: FarmScene, player: Player, bubbles: ActionBubbles): void {
  if (!DEBUG_ENABLED) return
  if (PERF_ENABLED && !probe) probe = new PerfProbe(game)
  const worldToPage = (worldX: number, worldY: number): ScreenPoint => pageOfWorld(game, scene, worldX, worldY)
  // Screen-fixed UI is placed in canvas art px, not world px.
  const screenToPage = (point: ScreenPoint): ScreenPoint => {
    const canvas = game.canvas.getBoundingClientRect()
    const cssPerArtPixel = canvas.width / game.scale.width
    return { x: canvas.left + point.x * cssPerArtPixel, y: canvas.top + point.y * cssPerArtPixel }
  }
  window.__ff2 = {
    ready: true,
    position: () => ({ u: player.position.x, v: player.position.y }),
    facing: () => player.facing,
    isWalking: () => player.isWalkingPath,
    textureMemory: () => textureMemory(game),
    workEffects: () => scene.workEffectsShown,
    animation: () => player.sprite.anims.currentAnim?.key ?? null,
    steps: () => player.stepsTaken,
    walkTo: (u, v) => scene.walkTo(u, v),
    fishing: () => scene.fishingDebug,
    tileToPage: (u, v) => {
      const world = tileToWorld(u, v, vec2())
      return worldToPage(world.x, world.y)
    },
    bubblesOnPage: () => bubbles.bubbleCentres().map((centre) => worldToPage(centre.x, centre.y)),
    lastAction: () => (scene.lastAction ? { target: scene.lastAction.target, action: scene.lastAction.action } : null),
    soil: (u, v) => {
      const soil = scene.soilAt(u, v)
      return { terrain: soil.terrain ?? null, wet: soil.wet }
    },
    pendingWork: () => scene.pendingWork,
    toolInHand: () => scene.toolInHand ?? null,
    doneButtonOnPage: () => {
      const button = scene.doneButtonCentre()
      return button ? screenToPage(button) : null
    },
    bubbleOptions: () => bubbles.shownOptions().map(({ action, seedId, count }) => ({ action, seedId, count })),
    player: () => {
      const store = scene.playerStore
      const doc = store.doc
      return {
        energy: energyAt(doc.energy, store.now()),
        maxEnergy: doc.energy.max,
        reis: doc.wallet.reis,
        level: doc.progress.level,
        xp: doc.progress.xp,
        canCharges: doc.tools.canCharges,
        inventory: doc.inventory.map((stack) => ({ ...stack })),
        shipping: doc.shipping.items.map((stack) => ({ ...stack })),
      }
    },
    tile: (u, v) => {
      const store = scene.playerStore
      const tile = store.doc.tiles[tileKey(u, v)]
      if (!tile) return null
      return {
        tilled: tile.tilled,
        wet: tile.wetUntil > store.now(),
        crop: tile.crop?.cropId ?? null,
        ripe: scene.isRipe(u, v),
        thirsty: scene.showsThirst(u, v),
      }
    },
    otherFarmers: () => scene.otherFarmerCount,
    connectionState: () => scene.connectionState,
    takeOverButtonOnPage: () => {
      const button = scene.takeOverButtonCentre()
      return button ? screenToPage(button) : null
    },
    pendingCommands: () => scene.pendingCommandCount,
    bagButtonOnPage: () => screenToPage(scene.bagPanel.buttonCentre()),
    bagStacks: () => scene.bagPanel.shownEntries().map((entry) => ({ ...entry })),
    bagTab: () => scene.bagPanel.shownTab,
    noticeText: () => scene.notice.shownText,
    noticeBounds: () => scene.notice.shownBounds,
    screenSize: () => ({ width: game.scale.width, height: game.scale.height }),
    bagCellOnPage: (index) => {
      const centre = scene.bagPanel.cellCentre(index)
      return centre && screenToPage(centre)
    },
    bagTabOnPage: (index) => {
      const centre = scene.bagPanel.tabCentre(index)
      return centre && screenToPage(centre)
    },
    energyTagCost: () => scene.energyTag.shownCost,
    cameraScroll: () => ({ x: scene.cameras.main.scrollX, y: scene.cameras.main.scrollY }),
    farmerPinOnPage: () => {
      const pin = scene.farmerPinCentre()
      return pin ? screenToPage(pin) : null
    },
    perfReset: () => probe?.reset(),
    perfStats: () => probe?.stats() ?? null,
  }
}
