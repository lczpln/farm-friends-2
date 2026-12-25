import type { ChorePins, ChorePinView } from '../chores/ChorePins'
import type { FarmerChores } from '../chores/FarmerChores'
import type { MovePiece } from '../edit/MovePiece'
import type { GiftFlow } from '../ui/friends/GiftFlow'
import type { Ground, GameMap, SoilWater } from '@ff2/shared'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import type { ConnectionWatch } from '../net/ConnectionWatch'
import type { Player } from '../entities/Player'
import type { FishingSpot } from '../fishing/FishingSpot'
import { bobberSpot, fishingStand } from '../fishing/fishingStand'
import { ACTION, type ActionId } from '../constants/interaction'
import type { SoilPainter } from '../interaction/SoilPainter'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import type { EnergyCostTag } from '../ui/EnergyCostTag'
import type { FloatingLabels } from '../ui/kit/FloatingLabels'
import type { FarmerPin } from '../ui/FarmerPin'
import type { ToolChip } from '../ui/hud/ToolChip'
import type { Toast } from '../ui/kit/Toast'
import type { TakenOverPanel } from '../ui/TakenOverPanel'
import type { WorkQueue } from '../work/WorkQueue'
import type { CropLayer } from './CropLayer'
import type { FarmPlots } from './FarmPlots'
import type { FarmSession } from './FarmSession'
import type { FarmTouch } from './FarmTouch'
import type { SceneVoice, VoiceShown } from '../voice/SceneVoice'
import type { FriendButton } from '../ui/friends/FriendsSheet'
import type { GardenGate } from './GardenGate'
import type { FarmMailbox } from './FarmMailbox'
import type { PorchJar, PorchJarState } from '../jar/PorchJar'
import type { CedinhoTour } from './CedinhoTour'
import type { WorkEffects } from './WorkEffects'
import type { AreaControl } from './AreaControl'

/** What the scripted checks read of the farm; everything is looked up when asked (the scene builds in steps). */
export interface FarmDebugParts {
  mover: MovePiece | undefined
  map: GameMap
  ground: Ground
  store: PlayerStore
  session: FarmSession | undefined
  connection: ConnectionWatch | undefined
  remoteFarmers: RemoteFarmers | undefined
  voice: SceneVoice | undefined
  plots: FarmPlots | undefined
  crops: CropLayer
  player: Player
  fishing: FishingSpot | undefined
  effects: WorkEffects
  work: WorkQueue
  chores: FarmerChores | undefined
  chorePins: ChorePins | undefined
  touch: FarmTouch
  painter: SoilPainter
  farmerPin: FarmerPin
  chip: ToolChip
  takenOver: TakenOverPanel
  toast: Toast
  bag: BagPanel
  hud: FarmHud
  gifts: GiftFlow
  costTag: EnergyCostTag
  labels: FloatingLabels
  gardenGate: GardenGate | undefined
  tour: CedinhoTour | undefined
  /** The hoe's and the can's work area (#401). */
  area: AreaControl | undefined
  mailbox: FarmMailbox | undefined
  jar: PorchJar | undefined
}

/** The farm as the scripted checks (Playwright smoke, perf walk) see it: `window.__ff2` reads these. */
export class FarmDebugView {
  constructor(private readonly parts: () => FarmDebugParts) {}

  get playerStore(): PlayerStore {
    return this.parts().store
  }

  get otherFarmerCount(): number {
    return this.parts().remoteFarmers?.count ?? 0
  }

  get voice(): VoiceShown | undefined {
    return this.parts().voice?.shown
  }

  /** 'up', 'reconnecting' or 'replaced'. */
  get connectionState(): string {
    return this.parts().connection?.state ?? 'up'
  }

  /** Whether the player is a visitor on someone else's farm. */
  get visiting(): boolean {
    return this.parts().session?.canWork === false
  }

  get pendingCommandCount(): number {
    return this.parts().session?.pendingCommands ?? 0
  }

  get notice(): Toast {
    return this.parts().toast
  }

  get bagPanel(): BagPanel {
    return this.parts().bag
  }

  /** The floating labels on show ("-2", "+4 XP"). */
  get floatingTexts(): string[] {
    return this.parts().labels.shownTexts()
  }

  get energyTag(): EnergyCostTag {
    return this.parts().costTag
  }

  /** The work effects on show. */
  get workEffectsShown(): string[] {
    return this.parts().effects.shown()
  }

  get pendingWork(): number {
    return this.parts().work.pending.length
  }

  /** What the farmer was told to do, in order: a map piece's id, or `plots`. */
  get chores(): (number | 'plots')[] {
    return (this.parts().chores?.all ?? []).map(({ work }) => (work.kind === 'plots' ? work.kind : work.pieceId))
  }

  /** The numbers over what waits, where they stand (world px). */
  get chorePins(): ChorePinView[] {
    return this.parts().chorePins?.views ?? []
  }

  /** The last action chosen in the bubbles. */
  get lastAction(): { target: string; action: string } | undefined {
    return this.parts().touch.lastAction
  }

  /** Cells outlined as taking water while the can is in hand (#154). */
  get waterOutlined(): string[] {
    return this.parts().plots?.waterOutlined ?? []
  }

  get toolInHand(): ActionId | undefined {
    const { painter, touch } = this.parts()
    if (touch.rodHeld) return ACTION.fish
    return painter.isHolding ? painter.action : undefined
  }

  takeOverButtonCentre(): { x: number; y: number } | null {
    return this.parts().takenOver.buttonCentre()
  }

  /** The Nível medal or the menu's Amigos row (the way to a friend's farm), or the clock (the weather panel). */
  menuPoint(which: 'medal' | 'friendsRow' | 'wikiRow' | 'clock'): { x: number; y: number } | null {
    return this.parts().hud.menuPoint(which)
  }

  /** The weather panel's rows as shown, once it stands still; null while it is closed or moving. */
  weatherPanelText(): string[][] | null {
    const panel = this.parts().hud.weatherPanel
    return panel.isSettled ? panel.text : null
  }

  /** A person's button on the friends sheet (accept, refuse, or a friend's gift or X), once the sheet stands still. */
  friendButton(name: string, which: FriendButton): { x: number; y: number } | null {
    return this.parts().hud.friendsSheet.buttonOf(name, which)
  }

  /** A plank of the question before a friendship ends, while it asks. */
  unfriendPlank(which: 'no' | 'yes'): { x: number; y: number } | null {
    return this.parts().hud.friendsSheet.unfriendPlank(which)
  }

  /** A plank of the gift paper over the Bolsa (#195), while it is open. */
  giftButton(which: 'less' | 'more' | 'all' | 'send'): { x: number; y: number } | undefined {
    return this.parts().gifts.giftPaper.buttonCentre(which)
  }

  /** The farmer's pin's middle on the screen while the farmer is off it. */
  farmerPinCentre(): { x: number; y: number } | undefined {
    return this.parts().farmerPin.centre()
  }

  /** The garden sign (#139), what one taps to select it; undefined on a farm without one. */
  gardenSignCentre(): { x: number; y: number } | undefined {
    return this.parts().gardenGate?.signCentre()
  }

  /** Whether the garden's paid show is playing (the sign takes no tap then). */
  get gardenBusy(): boolean {
    return this.parts().gardenGate?.busy ?? false
  }

  /** The mailbox (#289): whether its flag and balloon say a letter waits, a letter on show. */
  get mailbox(): { letterWaits: boolean; sheetOpen: boolean; giftReady: boolean; giftWaits: boolean } {
    const { mailbox } = this.parts()
    return {
      letterWaits: mailbox?.showsLetter ?? false,
      sheetOpen: mailbox?.sheetVisible ?? false,
      giftReady: mailbox?.giftReady ?? false,
      giftWaits: mailbox?.hasGift ?? false,
    }
  }

  /** The jar on the porch (#206): who waits in it, whether they are flying to the ring, what it says; none on a visit. */
  get porchJar(): PorchJarState | undefined {
    return this.parts().jar?.state
  }

  /** Tio Cedinho's tour (#137): the step on show, whether the hand and the view show the way, the Pular button's middle. */
  get tour(): {
    step: string | undefined
    hand: boolean
    guidesView: boolean
    skip: { x: number; y: number } | undefined
  } {
    const tour = this.parts().tour
    const guidesView = tour?.guidesView ?? false
    return { step: tour?.step, hand: tour?.handVisible ?? false, guidesView, skip: tour?.skipCentre() }
  }

  claimCentre() {
    return this.parts().mailbox?.claimCentre()
  }

  get movePreview() {
    return this.parts().mover?.preview
  }
  doneButtonCentre(): { x: number; y: number } | undefined {
    return this.parts().chip.doneButtonCentre()
  }

  /** The tool chip's work area slot (#401): its centre (screen art px) and the shape it shows, or undefined. */
  areaSlot(): { x: number; y: number; shape: string } | undefined {
    const { chip } = this.parts()
    const centre = chip.areaSlotCentre()
    const shape = chip.areaShown
    return centre && shape ? { ...centre, shape } : undefined
  }

  /** The cells of the area outlined on the ground ("u,v", skipped ones end in "-"), empty when none (#401). */
  get areaOutlined(): string {
    return this.parts().area?.outlined ?? ''
  }

  /** Whether the crop on a cell shows its thirst. */
  showsThirst(u: number, v: number): boolean {
    return this.parts().crops.thirstyCells.includes(`${u},${v}`)
  }

  isRipe(u: number, v: number): boolean {
    return this.parts().plots?.isRipe(u, v) ?? false
  }

  /** The ground at a cell. */
  soilAt(u: number, v: number): { terrain: string | undefined; wet: boolean; water: SoilWater } {
    const { ground } = this.parts()
    return { terrain: ground.terrainOf(u, v), wet: ground.isWet(u, v), water: ground.waterAt(u, v) }
  }

  get fishingDebug(): {
    state: string
    biome: string
    water: { u: number; v: number } | null
    bank: { u: number; v: number } | null
    msToTarget: number | null
    catchText: string | null
    escapeText: string | null
    leaping: boolean
    stars: number
  } {
    const { map, player, fishing, store, session } = this.parts()
    // The water nearest the farmer (where a cast from here would land), and the bank to stand on for it.
    const into = bobberSpot(map, player.position)
    const bank = into ? fishingStand(map, into, player.position) : undefined
    return {
      state: fishing?.state ?? 'idle',
      // The farm stood on: a friend's while visiting (#405).
      biome: session?.biome ?? store.doc.farm.biome,
      water: into ? { u: into.x, v: into.y } : null,
      bank: bank ? { u: bank.x, v: bank.y } : null,
      msToTarget: fishing?.msToTarget() ?? null,
      catchText: fishing?.catchText ?? null,
      ...(fishing?.feedback ?? { escapeText: null, leaping: false, stars: 0 }),
    }
  }
}
