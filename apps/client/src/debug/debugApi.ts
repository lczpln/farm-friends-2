import type { VoiceShown } from '../voice/SceneVoice'
import {
  chestSlotsOf,
  INTERIOR_MAP,
  energyPerMinute,
  energyAt,
  tileKey,
  tileToWorld,
  vec2,
  worldToTile,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { FarmScene } from '../scenes/FarmScene'
import type { FriendButton } from '../ui/friends/FriendsSheet'
import { DEBUG_ENABLED, PERF_ENABLED } from './debugFlags'
import { PerfProbe, type PerfStats } from './PerfProbe'
import { textureMemory } from './textureMemory'

import { worldToPage as pageOfWorld, type ScreenPoint } from './worldDebugApi'

/** What scripted checks (Playwright smoke and perf walk) can read and do. */
export interface DebugApi {
  /** Scripts can send their first key or tap once the loading cover releases input. */
  readonly ready: boolean
  readonly area: string | null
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
  /** Where the garden sign is on the page: a tap there selects it and opens its bubbles (#139). */
  gardenSignOnPage(garden?: 'first' | 'second'): ScreenPoint | null
  /** Whether the garden's paid show is playing (#139). */
  gardenBusy(): boolean
  /** Tio Cedinho's tour (#137): the step whose box shows (null when none), the hand, the view sent to the box, the Pular button on the page. */
  tour(): { step: string | null; hand: boolean; guidesView: boolean; skipOnPage: ScreenPoint | null }
  /** The collection button of an open order letter, once unfolded. */
  claimOnPage(): ScreenPoint | null
  /** The mailbox (#289): its flag and balloon say a letter waits, the Bolsa wears the envelope, a letter is open. */
  mailbox(): { letterWaits: boolean; sheetOpen: boolean; giftReady: boolean; giftWaits: boolean }
  /**
   * The jar on the porch (#206): where to tap it, how many wait in it, whether they are flying to the ring, and what a
   * tap on it (`note`) or its first opening (`told`) says while on show. Null on a visit.
   */
  porchJar(): {
    onPage: ScreenPoint
    waiting: number
    opening: boolean
    note: string | null
    told: string | null
  } | null
  lastAction(): { target: string; action: string } | null
  /** The ground at a cell: its terrain (undefined on a border) and whether it is watered. */
  /** water: SoilWater (0 dry, 1 drying, 2 wet). */
  soil(u: number, v: number): { terrain: string | null; wet: boolean; water: number }
  /** Cells marked for work, not yet done. */
  pendingWork(): number
  /** The action held as a tool ("Na mão"), or null. */
  toolInHand(): string | null
  /** Cells ("u,v") outlined as taking water while the can is in hand (#154). */
  waterOutlined(): string[]
  /** The lifted piece in tiles, and the two controls in page coordinates. */
  movePreview(): { ok: ScreenPoint; cancel: ScreenPoint; position: ScreenPoint; refusal: string | null } | null
  /** Where the "Pronto" button is on the page, or null when the strip is hidden. */
  doneButtonOnPage(): ScreenPoint | null
  /** The tool chip's work area slot on the page and the shape it shows, or null while hidden (#401). */
  areaSlotOnPage(): (ScreenPoint & { shape: string }) | null
  /** The area outlined on the ground: "u,v" cells, a skipped one ending in "-" (#401). */
  areaOutlined(): string
  /** What each open bubble does (action, and the seed and count on the planting arc). */
  bubbleOptions(): { action: string; seedId?: string; count?: number; caption?: string; locked?: boolean }[]
  /** The player doc's numbers (the prediction of the server's doc). */
  player(): {
    changingPose: boolean
    fedStalls: boolean[]
    fedSlots: boolean[]
    energyRate: number
    energy: number
    maxEnergy: number
    reis: number
    level: number
    xp: number
    canCharges: number
    inventory: { itemId: string; quality: number; qty: number }[]
    chest: { itemId: string; quality: number; qty: number }[]
    chestSlots: number
    /** What waits in the shipping box for the midnight collection. */
    shipping: { itemId: string; quality: number; qty: number }[]
    /** The garden inside the fence, in plots. */
    garden: { cols: number; rows: number }
    secondGarden?: { size?: { cols: number; rows: number }; u: number; v: number; bica: number; building?: boolean }
    bica: number
    bicaJob?: string
    /** Tio Cedinho's tour step in the doc (#137). */
    tourStep: string
  }
  /** The doc's record of a cell (null when untouched). */
  /** A plot as the doc has it, and whether its crop shows thirst (a drop over it). */
  tile(
    u: number,
    v: number,
  ): { tilled: boolean; wet: boolean; crop: string | null; ripe: boolean; thirsty: boolean } | null
  /** Whether a plot has a friend's good luck powder, as the room tells everyone on the farm. */
  isLucky(u: number, v: number): boolean
  bagButtonOnPage(): ScreenPoint
  bagActionOnPage(): ScreenPoint | null
  bagQuickOnPage(): ScreenPoint | null
  bagQuantityOnPage(part: 'minus' | 'value' | 'plus'): ScreenPoint | null
  bagPageOnPage(dir: -1 | 1): ScreenPoint | null
  bagQuantity(): number
  /** The cells the open panel shows (bag, seed crate or shipping box), in order. */
  bagStacks(): { itemId: string; quality: number; qty: number; label: string }[]
  /** The open sheet's footer (#350): the name, the receipt as one line ("10 X 2"), the amount it ends on. */
  bagFooter(): { name: string; receipt: string; amount: number | null } | null
  /** Whether the farm currently shows an image with this atlas frame. */
  hasFrame(frame: string): boolean
  /** The ground point (tiles) the guard dog sits at, null while there is none. */
  guardDogTile(): { x: number; y: number } | null
  /** The notice shown under the top bar, or null. */
  noticeText(): string | null
  /** The floating labels on show ("-2", "+4 XP"). */
  floatingTexts(): string[]
  /** The notice's paper on the game's screen (game px), or null. */
  noticeBounds(): { left: number; right: number; top: number; bottom: number } | null
  /** The game's screen size (game px). */
  screenSize(): { width: number; height: number }
  /** The open panel's tab index, -1 when closed. */
  bagTab(): number
  /** The Bolsa is closed and off the screen: a tap reaches the ground. */
  bagGone(): boolean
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
  /** The loading has left and the farm is in play (a visitor's walk in through the gate has begun). */
  mapIn(): boolean
  /** Whether the farm on show is someone else's (a visit). */
  visiting(): boolean
  /** Farm commands sent and not yet answered by the server. */
  pendingCommands(): number
  cameraScroll(): ScreenPoint
  /** Where the farmer's pin is on the page while the farmer is off the screen, or null. */
  farmerPinOnPage(): ScreenPoint | null
  /** The Nível medal, the menu's Amigos or Wiki row, or the HUD clock on the page (null while the menu still moves). */
  menuPointOnPage(which: 'medal' | 'friendsRow' | 'wikiRow' | 'clock'): ScreenPoint | null
  /** The weather panel's rows as shown (#306), null while it is closed or still moving. */
  weatherPanelText(): string[][] | null
  /** A person's button on the friends sheet (accept, refuse, a friend's gift), null until it stands still. */
  friendButtonOnPage(name: string, which: FriendButton): ScreenPoint | null
  /** A plank of the question before a friendship ends, while it asks. */
  unfriendPlankOnPage(which: 'no' | 'yes'): ScreenPoint | null
  /** A plank of the gift paper over the Bolsa (#195), null while it is closed. */
  giftButtonOnPage(which: 'less' | 'more' | 'all' | 'send'): ScreenPoint | null
  /** The voice chat (#647): the microphone button and each other player's name chip on the page. */
  voice(): VoiceShown | null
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
    escapeText: string | null
    leaping: boolean
    stars: number
  }
  /** Video memory of every loaded texture (RGBA, MB) and character sheet / baked paperdoll counts. */
  textureMemory(): { mb: number; characterSheets: number; bakedPaperdolls: number }
  /** Holds the farm's simulation step still (no walking or work) while pointer and socket events keep running. */
  setFrozen(frozen: boolean): void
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
  const worldToPage = (worldX: number, worldY: number): ScreenPoint => pageOfWorld(game, scene, worldX, worldY)
  // Screen-fixed UI is placed in canvas art px, not world px.
  const screenToPage = (point: ScreenPoint): ScreenPoint => {
    const canvas = game.canvas.getBoundingClientRect()
    const cssPerArtPixel = canvas.width / game.scale.width
    return { x: canvas.left + point.x * cssPerArtPixel, y: canvas.top + point.y * cssPerArtPixel }
  }
  window.__ff2 = {
    get area() {
      return scene.currentArea
    },
    get ready() {
      return scene.mapIn
    },
    position: () => ({ u: player.position.x, v: player.position.y }),
    facing: () => player.facing,
    isWalking: () => player.isWalkingPath,
    textureMemory: () => textureMemory(game),
    workEffects: () => scene.debugView.workEffectsShown,
    animation: () => player.sprite.anims.currentAnim?.key ?? null,
    steps: () => player.stepsTaken,
    walkTo: (u, v) => scene.walkTo(u, v),
    fishing: () => scene.debugView.fishingDebug,
    tileToPage: (u, v) => {
      const world = tileToWorld(u, v, vec2())
      return worldToPage(world.x * player.areaScale, world.y * player.areaScale)
    },
    bubblesOnPage: () => bubbles.bubbleCentres().map((centre) => worldToPage(centre.x, centre.y)),
    gardenBusy: () => scene.debugView.gardenBusy,
    tour: () => {
      const tour = scene.debugView.tour
      return {
        step: tour.step ?? null,
        hand: tour.hand,
        guidesView: tour.guidesView,
        skipOnPage: tour.skip ? screenToPage(tour.skip) : null,
      }
    },
    mailbox: () => scene.debugView.mailbox,
    porchJar: () => {
      const jar = scene.debugView.porchJar
      if (!jar) return null
      const { centre, ...state } = jar
      return { onPage: screenToPage(centre), ...state }
    },
    claimOnPage: () => {
      const p = scene.debugView.claimCentre()
      return p ? screenToPage(p) : null
    },
    gardenSignOnPage: (garden) => {
      const centre = scene.debugView.gardenSignCentre(garden)
      return centre ? worldToPage(centre.x, centre.y) : null
    },
    lastAction: () =>
      scene.debugView.lastAction
        ? { target: scene.debugView.lastAction.target, action: scene.debugView.lastAction.action }
        : null,
    soil: (u, v) => {
      const soil = scene.debugView.soilAt(u, v)
      return { terrain: soil.terrain ?? null, wet: soil.wet, water: soil.water }
    },
    pendingWork: () => scene.debugView.pendingWork,
    toolInHand: () => scene.debugView.toolInHand ?? null,
    waterOutlined: () => scene.debugView.waterOutlined,
    movePreview: () => {
      const preview = scene.debugView.movePreview
      return preview ? { ...preview, ok: screenToPage(preview.ok), cancel: screenToPage(preview.cancel) } : null
    },
    doneButtonOnPage: () => {
      const button = scene.debugView.doneButtonCentre()
      return button ? screenToPage(button) : null
    },
    areaSlotOnPage: () => {
      const slot = scene.debugView.areaSlot()
      return slot ? { ...screenToPage(slot), shape: slot.shape } : null
    },
    areaOutlined: () => scene.debugView.areaOutlined,
    bubbleOptions: () =>
      bubbles.shownOptions().map(({ action, seedId, count, caption, locked }) => ({
        action,
        seedId,
        count,
        caption: caption?.text,
        locked,
      })),
    player: () => {
      const store = scene.debugView.playerStore
      const doc = store.doc
      return {
        fedStalls: doc.barn.animals.map((a) => !!a.slot),
        fedSlots: doc.coop.hens.map((h) => h.slot > 0),
        energy: energyAt(doc.energy, store.now()),
        changingPose: scene.changingPose,
        energyRate: energyPerMinute(doc.energy),
        maxEnergy: doc.energy.max,
        reis: doc.wallet.reis,
        level: doc.progress.level,
        xp: doc.progress.xp,
        canCharges: doc.tools.canCharges,
        inventory: doc.inventory.map((stack) => ({ ...stack })),
        chest: doc.chest.map((stack) => ({ ...stack })),
        chestSlots: chestSlotsOf(doc),
        shipping: doc.shipping.items.map((stack) => ({ ...stack })),
        garden: { ...doc.garden },
        secondGarden: doc.layout.secondGarden,
        bica: doc.repairs.bica ?? 0,
        bicaJob: doc.builds.flatMap(({ what }) =>
          typeof what === 'object' && what.repair === 'bica' ? [what.garden ?? 'first'] : [],
        )[0],
        tourStep: doc.tour.step,
      }
    },
    tile: (u, v) => {
      const store = scene.debugView.playerStore
      const tiles = store.doc.location.mapId === INTERIOR_MAP.estufa ? store.doc.estufa : store.doc.tiles
      const tile = tiles?.[tileKey(u, v)]
      if (!tile) return null
      return {
        tilled: tile.tilled,
        wet: tile.wetUntil > store.now(),
        crop: tile.crop?.cropId ?? null,
        ripe: scene.debugView.isRipe(u, v),
        thirsty: scene.debugView.showsThirst(u, v),
      }
    },
    isLucky: (u, v) => scene.debugView.isLucky(u, v),
    otherFarmers: () => scene.debugView.otherFarmerCount,
    connectionState: () => scene.debugView.connectionState,
    takeOverButtonOnPage: () => {
      const button = scene.debugView.takeOverButtonCentre()
      return button ? screenToPage(button) : null
    },
    pendingCommands: () => scene.debugView.pendingCommandCount,
    bagButtonOnPage: () => screenToPage(scene.debugView.bagPanel.buttonCentre()),
    bagStacks: () => scene.debugView.bagPanel.shownEntries().map((entry) => ({ ...entry })),
    bagFooter: () => {
      const footer = scene.debugView.bagPanel.footer()
      if (!footer) return null
      const receipt = footer.receipt.map((part) => part.text).join(' ')
      return { name: footer.name, receipt, amount: footer.amount ?? null }
    },
    bagTab: () => scene.debugView.bagPanel.shownTab,
    bagGone: () => scene.debugView.bagPanel.isGone,
    guardDogTile: () => {
      const dog = scene.children.list.find(
        (child): child is Phaser.GameObjects.Sprite =>
          child instanceof Phaser.GameObjects.Sprite && child.visible && child.texture.key === 'personagem_cachorro',
      )
      return dog ? worldToTile(dog.x, dog.y, vec2()) : null
    },
    hasFrame: (frame) =>
      scene.children.list.some(
        (child) => child instanceof Phaser.GameObjects.Image && child.visible && child.frame.name === frame,
      ),
    noticeText: () => scene.debugView.notice.shownText,
    floatingTexts: () => scene.debugView.floatingTexts,
    noticeBounds: () => scene.debugView.notice.shownBounds,
    screenSize: () => ({ width: game.scale.width, height: game.scale.height }),
    bagActionOnPage: () => {
      const p = scene.debugView.bagPanel.actionCentre()
      return p && screenToPage(p)
    },
    bagQuickOnPage: () => {
      const p = scene.debugView.bagPanel.quickCentre()
      return p && screenToPage(p)
    },
    bagQuantityOnPage: (part) => {
      const p = scene.debugView.bagPanel.quantityCentre(part)
      return p && screenToPage(p)
    },
    bagPageOnPage: (dir) => {
      const p = scene.debugView.bagPanel.pageCentre(dir)
      return p && screenToPage(p)
    },
    bagQuantity: () => scene.debugView.bagPanel.selectedQty,
    bagCellOnPage: (index) => {
      const centre = scene.debugView.bagPanel.cellCentre(index)
      return centre && screenToPage(centre)
    },
    bagTabOnPage: (index) => {
      const centre = scene.debugView.bagPanel.tabCentre(index)
      return centre && screenToPage(centre)
    },
    energyTagCost: () => scene.debugView.energyTag.shownCost,
    cameraScroll: () => ({ x: scene.cameras.main.scrollX, y: scene.cameras.main.scrollY }),
    visiting: () => scene.debugView.visiting,
    mapIn: () => scene.mapIn,
    menuPointOnPage: (which) => {
      const point = scene.debugView.menuPoint(which)
      return point && screenToPage(point)
    },
    voice: () => {
      const shown = scene.debugView.voice
      if (!shown) return null
      return {
        ...shown,
        mic: shown.mic && { ...shown.mic, ...screenToPage(shown.mic) },
        names: shown.names.map((chip) => ({ ...chip, ...worldToPage(chip.x, chip.y) })),
      }
    },
    weatherPanelText: () => scene.debugView.weatherPanelText(),
    friendButtonOnPage: (name, which) => {
      const point = scene.debugView.friendButton(name, which)
      return point && screenToPage(point)
    },
    unfriendPlankOnPage: (which) => {
      const point = scene.debugView.unfriendPlank(which)
      return point && screenToPage(point)
    },
    giftButtonOnPage: (which) => {
      const point = scene.debugView.giftButton(which)
      return point ? screenToPage(point) : null
    },
    farmerPinOnPage: () => {
      const pin = scene.debugView.farmerPinCentre()
      return pin ? screenToPage(pin) : null
    },
    perfReset: () => probe?.reset(),
    perfStats: () => probe?.stats() ?? null,
    setFrozen: (frozen) => {
      scene.frozen = frozen
    },
  }
  // A farm left for another (a visit, a reload of the scene) takes its API with it: checks wait for the next one.
  const api = window.__ff2
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    if (window.__ff2 === api) window.__ff2 = undefined
  })
}
