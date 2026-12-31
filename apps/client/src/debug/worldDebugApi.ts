import { tileToWorld, vec2, type CastPhase } from '@ff2/shared'
import type { BagPanel } from '../ui/BagPanel'
import type Phaser from 'phaser'
import type { SceneChores } from '../chores/SceneChores'
import { dollsDressing } from '../entities/Paperdoll'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { WeatherState } from '../world/Weather'
import type { LightingState } from '../world/WorldLighting'
import { DEBUG_ENABLED } from './debugFlags'
import { textureMemory, texturePeak } from './textureMemory'

export interface ScreenPoint {
  x: number
  y: number
}

/** What scripted checks can read and do on whichever map is playing (farm or village). */
export interface WorldDebugApi {
  /** The playing scene's key (`farm`, `village`). */
  scene(): string
  position(): { u: number; v: number }
  isWalking(): boolean
  /** Whether they are in the saddle (#888); null while getting on or off. */
  isRiding(): boolean | null
  /** Can a tap land at its final page position after a walk with the camera following? */
  readyAfterWalk(): boolean
  walkTo(u: number, v: number): boolean
  /** Where a ground point (tiles) is on the page, in CSS px, for real clicks. */
  tileToPage(u: number, v: number): ScreenPoint
  /** Where the open action bubbles are on the page, in CSS px. */
  bubblesOnPage(): ScreenPoint[]
  /** What each open bubble does. */
  bubbleActions(): string[]
  /** What each open bubble says it does where a number stands for it (a cart floor, #649). */
  bubbleLabels(): (string | undefined)[]
  /**
   * What the farmer was told to do, in order (the first is the one he is on): a wild thing's id, `plots`, or what names
   * an errand (`chores/Errand`).
   */
  chores(): (number | string)[]
  /** The numbers over what waits its turn, and where to tap each on the page. */
  choreNumbersOnPage(): (ScreenPoint & { number: number })[]
  /** The names of the other players drawn on this map. */
  otherPlayers(): string[]
  /** The village's people drawn now (name and where they stand, tiles); none off the village. */
  npcs(): { name: string; u: number; v: number }[]
  /** The world's runtime light now (hour colour, night lights). */
  lighting(): LightingState | undefined
  /** The weather drawn now (#304): the sky's kind, drops, puddles, flashes; none where there is no sky. */
  weather(): WeatherState | undefined
  /** Texture memory held now, in MB (decoded RGBA). */
  textureMb(): number
  /** The most texture memory held at once since the last reset (a map trip's peak), in MB. */
  texturePeakMb(): number
  resetTexturePeak(): void
  /** Character looks still loading or baking (0 once every figure on the map is dressed). */
  dollsDressing(): number
  /** Where the open donation paper's button for an amount is on the page (village, #174); null when closed. */
  donationButtonOnPage(amount: number): ScreenPoint | null
  /** Where the donation paper's Golden Book plank is on the page (village, #175); null when closed. */
  goldenBookButtonOnPage(): ScreenPoint | null
  /** Where the order paper's Entregar plank for an order is on the page (village, #194); null when closed or done. */
  orderDeliverButtonOnPage(index: number): ScreenPoint | null
  /** Where the open forge paper's Forjar plank is on the page (village, #170); null when it cannot be pressed. */
  forgeButtonOnPage(): ScreenPoint | null
  /** Where a carpentry row's Consertar plank is on the page (village, #273); null when closed or not orderable. */
  repairButtonOnPage(repair: string): ScreenPoint | null
  decorationOnPage(target: 'tab' | 'buy'): ScreenPoint | null
  /** The new work in hand over the farm seen from the village: where it is and its buttons (page, CSS px). */
  placePreview(): { position: ScreenPoint; ok: ScreenPoint; cancel: ScreenPoint; refusal: string | null } | null
  fishingGear(): { rod: string; bait?: string } | null
  bagItem(index: number): string | undefined
  bagButtonOnPage(): ScreenPoint | null
  bagActionLabel(): string | null
  bagActionOnPage(): ScreenPoint | null
  bagQuickOnPage(): ScreenPoint | null
  /** Where the selected seed's "i" is on the page (#648); null without a seed card. */
  bagInfoOnPage(): ScreenPoint | null
  bagQuantityOnPage(part: 'minus' | 'value' | 'plus'): ScreenPoint | null
  bagPageOnPage(dir: -1 | 1): ScreenPoint | null
  bagQuantity(): number
  bagStackCount(index: number): number | null
  /** Who speaks in the open speech box and what (village); null when none is open. */
  npcLine(): { npc: string; line: string } | null
  /** The player's réis as the client holds them (null where the map has no store). */
  reis(): number | null
  /** Where a cell of the open Bolsa sheet is on the page (village); null when closed. */
  bagCellOnPage(index: number): ScreenPoint | null
  /** Where a folder tab of the open Bolsa sheet is on the page (village, the Forja's Fundir tab #173); null when closed. */
  bagTabOnPage(index: number): ScreenPoint | null
  /** The mine floor's rocks standing now, by ore and foot (mine, #182). */
  mineRocks(): { id: number; ore: string; u: number; v: number }[]
  /** The floor's passage rock: its foot and whether the stair is open (mine, #183); null on the deepest floor. */
  minePassage(): { u: number; v: number; open: boolean } | null
  /** The trail's doors by name, with their middles (trail, #337). */
  trailDoors(): { name: string; u: number; v: number }[]
  /** The stickers over the farmers now, as their sheet's tags. */
  stickers(): string[]
  /** What the gates on the trail wear, by farm; a farm not listed has a bare gate or none yet. */
  gateDecorations(): Record<string, string[]>
  /** The stalls on the trail (#756): whose, whether the sign says ABERTO, and where they stand. */
  gateStalls(): { farm: string; open: boolean; own: boolean; u: number; v: number }[]
  /** Where the coin over the player's own stall is on the page; null while no réis wait there. */
  stallCoinOnPage(): ScreenPoint | null
  /** The gate plaques on show (trail, #639): their door's name and their middle on the page, in CSS px. */
  gatePlaquesOnPage(): (ScreenPoint & { name: string })[]
  /** The biome of the trail's hanging sign now, null when none hangs (trail, #337). */
  biomeSign(): string | null
  placeSigns(): { label: string; style: string; weather?: string }[]
  /** Fishing on the river (#275); null elsewhere. */
  riverFishing(): RiverFishingDebug | null
  /** The forest sign's sheet once open and still: its tab and names (Morro, #321); null when closed. */
  forestRanking(): { tab: number; names: string[] } | null
  forestRankingTabOnPage(index: number): ScreenPoint | null
  /** The Morro's cells a tree seed can go in now. */
  forestFreeCells(): { u: number; v: number }[]
  /** Whether a tree seed is in the hand on the Morro. */
  forestSeedInHand(): boolean
  /** The green check that puts the seed in hand away (Morro). */
  seedDoneButtonOnPage(): ScreenPoint | null
}

declare global {
  interface Window {
    __ff2world?: WorldDebugApi
  }
}

/** What a map scene hands the world debug API. */
export interface WorldDebugSource {
  player: Player
  bubbles: ActionBubbles
  walkTo: (u: number, v: number) => boolean
  /** What the farmer was told to do (where there are things to clear). */
  queue?: () => SceneChores | undefined
  otherPlayers?: () => string[]
  npcs?: () => { name: string; u: number; v: number }[]
  lighting?: () => LightingState
  weather?: () => WeatherState
  /** The open donation paper's button for an amount, in screen px (village, #174). */
  donationButton?: (amount: number) => ScreenPoint | undefined
  goldenBookButton?: () => ScreenPoint | undefined
  /** The open order paper's Entregar plank for an order, in screen px (village, #194). */
  orderDeliverButton?: (index: number) => ScreenPoint | undefined
  /** The forge paper's Forjar plank, in screen px (village, #170). */
  forgeButton?: () => ScreenPoint | undefined
  /** A carpentry row's Consertar plank, in screen px (village, #273). */
  repairButton?: (repair: string) => ScreenPoint | undefined
  placePreview?: () =>
    { position: ScreenPoint; ok: ScreenPoint; cancel: ScreenPoint; refusal: string | null } | undefined
  decoration?: (target: 'tab' | 'buy') => ScreenPoint | undefined
  fishingGear?: () => { rod: string; bait?: string }
  bagPanel?: BagPanel
  /** The open speech box (village). */
  npcLine?: () => { npc: string; line: string } | undefined
  /** The player's réis. */
  reis?: () => number
  /** A cell of the open Bolsa sheet, in screen px. */
  bagCell?: (index: number) => ScreenPoint | null
  /** A folder tab of the open Bolsa sheet, in screen px. */
  bagTab?: (index: number) => ScreenPoint | null
  /** The mine floor's rocks standing now (mine). */
  mineRocks?: () => { id: number; ore: string; u: number; v: number }[]
  /** The floor's passage rock (mine, #183). */
  minePassage?: () => { u: number; v: number; open: boolean } | null
  /** The trail's doors (trail, #337). */
  trailDoors?: () => { name: string; u: number; v: number }[]
  gateDecorations?: () => Record<string, string[]>
  stickers?: () => string[]
  gateStalls?: () => { farm: string; open: boolean; own: boolean; u: number; v: number }[]
  /** In world px. */
  stallCoin?: () => ScreenPoint | null
  /** The gate plaques on show (trail, #639), in world px. */
  gatePlaques?: () => { name: string; x: number; y: number }[]
  /** The biome sign hanging now (trail, #337). */
  biomeSign?: () => string | undefined
  /** Fishing on the river (#275): what the farm's `__ff2.fishing()` says, and the catch over another angler's head. */
  riverFishing?: () => RiverFishingDebug
  /** The forest sign's open, settled sheet: its tab and the names in it (Morro, #321). */
  forestRanking?: () => { tab: number; names: string[] } | undefined
  forestRankingTab?: (index: number) => ScreenPoint | null
  forestFreeCells?: () => { u: number; v: number }[]
  forestSeedInHand?: () => boolean
  seedDoneButton?: () => ScreenPoint | undefined
}

export interface RiverFishingDebug {
  state: string
  water: { u: number; v: number } | null
  bank: { u: number; v: number } | null
  msToTarget: number | null
  catchText: string | null
  /** Whether the rod is in hand between casts. */
  rodHeld: boolean
  /** What the other anglers' lines are doing now, and the words over what they landed. */
  others: { phases: CastPhase[]; catches: string[] }
}

/** World px on the page (CSS px), for a scene's main camera. */
export function worldToPage(game: Phaser.Game, scene: Phaser.Scene, worldX: number, worldY: number): ScreenPoint {
  const camera = scene.cameras.main
  const canvas = game.canvas.getBoundingClientRect()
  const cssPerArtPixel = (camera.zoom * canvas.width) / game.scale.width
  return {
    x: canvas.left + (worldX - camera.worldView.x) * cssPerArtPixel,
    y: canvas.top + (worldY - camera.worldView.y) * cssPerArtPixel,
  }
}

/** Screen px (the HUD's space) on the page, in CSS px. */
function screenToPage(game: Phaser.Game, at: ScreenPoint): ScreenPoint {
  const canvas = game.canvas.getBoundingClientRect()
  const cssPerArtPixel = canvas.width / game.scale.width
  return { x: canvas.left + at.x * cssPerArtPixel, y: canvas.top + at.y * cssPerArtPixel }
}

/** Sets `window.__ff2world` to the scene now playing (debug builds only). */
export function exposeWorldDebugApi(game: Phaser.Game, scene: Phaser.Scene, source: WorldDebugSource): void {
  if (!DEBUG_ENABLED) return
  const { player, bubbles } = source
  const peak = texturePeak(game)
  window.__ff2world = {
    scene: () => scene.scene.key,
    position: () => ({ u: player.position.x, v: player.position.y }),
    isWalking: () => player.isWalkingPath,
    isRiding: () => (player.isMounting ? null : player.horse !== undefined),
    readyAfterWalk: () => {
      if (!scene.input.enabled || player.isWalkingPath) return false
      // PixelCamera rounds the scroll. The drawn view has caught up once the foot is within half an art pixel.
      const view = scene.cameras.main.worldView
      return Math.abs(player.sprite.x - view.centerX) <= 0.5 && Math.abs(player.sprite.y - view.centerY) <= 0.5
    },
    walkTo: (u, v) => source.walkTo(u, v),
    tileToPage: (u, v) => {
      const world = tileToWorld(u, v, vec2())
      return worldToPage(game, scene, world.x, world.y)
    },
    bubblesOnPage: () => bubbles.bubbleCentres().map((centre) => worldToPage(game, scene, centre.x, centre.y)),
    bubbleActions: () => bubbles.shownOptions().map((option) => option.action),
    bubbleLabels: () => bubbles.shownOptions().map((option) => option.label),
    chores: () =>
      (source.queue?.()?.chores.all ?? []).map(({ work }) => {
        if (work.kind === 'errand') return work.errand.key
        return work.kind === 'wild' ? work.pieceId : work.kind
      }),
    choreNumbersOnPage: () =>
      (source.queue?.()?.pins.views ?? []).map(({ number, x, y }) => ({ number, ...worldToPage(game, scene, x, y) })),
    otherPlayers: () => source.otherPlayers?.() ?? [],
    npcs: () => source.npcs?.() ?? [],
    lighting: () => source.lighting?.(),
    weather: () => source.weather?.(),
    textureMb: () => textureMemory(game).mb,
    texturePeakMb: () => peak.read(),
    resetTexturePeak: () => peak.reset(),
    dollsDressing: () => dollsDressing(game),
    forestRanking: () => source.forestRanking?.() ?? null,
    forestFreeCells: () => source.forestFreeCells?.() ?? [],
    forestSeedInHand: () => source.forestSeedInHand?.() ?? false,
    seedDoneButtonOnPage: () => {
      const at = source.seedDoneButton?.()
      return at ? screenToPage(game, at) : null
    },
    forestRankingTabOnPage: (index) => {
      const at = source.forestRankingTab?.(index)
      return at ? screenToPage(game, at) : null
    },
    donationButtonOnPage: (amount) => {
      const at = source.donationButton?.(amount)
      return at ? screenToPage(game, at) : null
    },
    goldenBookButtonOnPage: () => {
      const at = source.goldenBookButton?.()
      return at ? screenToPage(game, at) : null
    },
    orderDeliverButtonOnPage: (index) => {
      const at = source.orderDeliverButton?.(index)
      return at ? screenToPage(game, at) : null
    },
    bagActionLabel: () => source.bagPanel?.actionLabel() ?? null,
    bagActionOnPage: () => {
      const p = source.bagPanel?.actionCentre()
      return p ? screenToPage(game, p) : null
    },
    bagInfoOnPage: () => {
      const p = source.bagPanel?.infoCentre()
      return p ? screenToPage(game, p) : null
    },
    bagQuickOnPage: () => {
      const p = source.bagPanel?.quickCentre()
      return p ? screenToPage(game, p) : null
    },
    bagQuantityOnPage: (part) => {
      const p = source.bagPanel?.quantityCentre(part)
      return p ? screenToPage(game, p) : null
    },
    bagPageOnPage: (dir) => {
      const p = source.bagPanel?.pageCentre(dir)
      return p ? screenToPage(game, p) : null
    },
    bagQuantity: () => source.bagPanel?.selectedQty ?? 0,
    bagStackCount: (index) => source.bagPanel?.shownEntries()[index]?.qty ?? null,
    bagCellOnPage: (index) => {
      const at = source.bagCell?.(index)
      return at ? screenToPage(game, at) : null
    },
    bagTabOnPage: (index) => {
      const at = source.bagTab?.(index)
      return at ? screenToPage(game, at) : null
    },
    mineRocks: () => source.mineRocks?.() ?? [],
    minePassage: () => source.minePassage?.() ?? null,
    trailDoors: () => source.trailDoors?.() ?? [],
    stickers: () => source.stickers?.() ?? [],
    gateDecorations: () => source.gateDecorations?.() ?? {},
    gateStalls: () => source.gateStalls?.() ?? [],
    stallCoinOnPage: () => {
      const at = source.stallCoin?.()
      return at ? worldToPage(game, scene, at.x, at.y) : null
    },
    gatePlaquesOnPage: () =>
      (source.gatePlaques?.() ?? []).map(({ name, x, y }) => ({ name, ...worldToPage(game, scene, x, y) })),
    biomeSign: () => source.biomeSign?.() ?? null,
    placeSigns: () =>
      scene.children.getAll('name', 'place-sign').map((sign) => ({
        label: sign.getData('label') as string,
        style: sign.getData('style') as string,
        weather: sign.getData('weather') as string | undefined,
      })),
    forgeButtonOnPage: () => {
      const at = source.forgeButton?.()
      return at ? screenToPage(game, at) : null
    },
    npcLine: () => source.npcLine?.() ?? null,
    reis: () => source.reis?.() ?? null,
    decorationOnPage: (target) => {
      const at = source.decoration?.(target)
      return at ? screenToPage(game, at) : null
    },
    placePreview: () => {
      const preview = source.placePreview?.()
      if (!preview) return null
      const { ok, cancel } = preview
      return { ...preview, ok: screenToPage(game, ok), cancel: screenToPage(game, cancel) }
    },
    fishingGear: () => source.fishingGear?.() ?? null,
    riverFishing: () => source.riverFishing?.() ?? null,
    bagItem: (index) => source.bagPanel?.shownEntries()[index]?.itemId,
    bagButtonOnPage: () => {
      const at = source.bagPanel?.buttonCentre()
      return at ? screenToPage(game, at) : null
    },
    repairButtonOnPage: (repair) => {
      const at = source.repairButton?.(repair)
      return at ? screenToPage(game, at) : null
    },
  }
}
