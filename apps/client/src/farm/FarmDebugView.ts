import type { SoilWater } from '@ff2/shared'
import { ACTION, type ActionId } from '../constants/interaction'
import { bobberSpot, fishingStand } from '../fishing/fishingStand'
import type { PorchJarState } from '../jar/PorchJar'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { EnergyCostTag } from '../ui/EnergyCostTag'
import type { FarmerPin } from '../ui/FarmerPin'
import type { FriendButton } from '../ui/friends/FriendsSheet'
import type { Toast } from '../ui/kit/Toast'
import type { VoiceShown } from '../voice/SceneVoice'
import type { FarmMap } from './sections/FarmMap'
import type { FarmSections } from './sections/FarmSections'

/** Where the scripted checks look; asked each time, as the scene builds in steps and is made again on every trip. */
export interface FarmDebugSource {
  scene: FarmMap
  /** None while the farm loads. */
  farm: FarmSections | undefined
  farmerPin: FarmerPin
}

/** The farm as the scripted checks (Playwright smoke, perf walk) see it: `window.__ff2` reads these. */
export class FarmDebugView {
  constructor(private readonly source: () => FarmDebugSource) {}

  private get scene(): FarmMap {
    return this.source().scene
  }

  private get farm(): FarmSections | undefined {
    return this.source().farm
  }

  get playerStore(): PlayerStore {
    return this.scene.store
  }

  get otherFarmerCount(): number {
    return this.scene.remote?.count ?? 0
  }

  get voice(): VoiceShown | undefined {
    return this.scene.voice?.shown
  }

  /** 'up', 'reconnecting' or 'replaced'. */
  get connectionState(): string {
    return this.scene.connection?.state ?? 'up'
  }

  /** Whether the player is a visitor on someone else's farm. */
  get visiting(): boolean {
    return this.scene.session?.canWork === false
  }

  get pendingCommandCount(): number {
    return this.scene.session?.pendingCommands ?? 0
  }

  get notice(): Toast {
    return this.scene.toast
  }

  get bagPanel(): BagPanel {
    return this.scene.bag
  }

  /** The floating labels on show ("-2", "+4 XP"). */
  get floatingTexts(): string[] {
    return this.scene.feel.labels.shownTexts()
  }

  get energyTag(): EnergyCostTag {
    return this.scene.costTag
  }

  /** The work effects on show. */
  get workEffectsShown(): string[] {
    return this.scene.effects.shown()
  }

  get pendingWork(): number {
    return this.farm?.hand.work.pending.length ?? 0
  }

  /** The last action chosen in the bubbles. */
  get lastAction(): { target: string; action: string } | undefined {
    return this.farm?.hand.touch.held.lastAction
  }

  /** Cells outlined as taking water while the can is in hand (#154). */
  get waterOutlined(): string[] {
    return this.farm?.field.plots?.waterOutlined ?? []
  }

  get toolInHand(): ActionId | undefined {
    if (this.scene.chip.holdsRod) return ACTION.fish
    const painter = this.farm?.hand.painter
    return painter?.isHolding ? painter.action : undefined
  }

  takeOverButtonCentre(): { x: number; y: number } | null {
    return this.scene.connection?.takenOver?.buttonCentre() ?? null
  }

  /** The Nível medal or the menu's Amigos row (the way to a friend's farm), or the clock (the weather panel). */
  menuPoint(which: 'medal' | 'friendsRow' | 'wikiRow' | 'clock'): { x: number; y: number } | null {
    return this.scene.hud.menuPoint(which)
  }

  /** The weather panel's rows as shown, once it stands still; null while it is closed or moving. */
  weatherPanelText(): string[][] | null {
    const panel = this.scene.hud.weatherPanel
    return panel?.isSettled ? panel.text : null
  }

  /** A person's button on the friends sheet (accept, refuse, or a friend's gift or X), once the sheet stands still. */
  friendButton(name: string, which: FriendButton): { x: number; y: number } | null {
    return this.scene.hud.friendsSheet?.buttonOf(name, which) ?? null
  }

  /** A plank of the question before a friendship ends, while it asks. */
  unfriendPlank(which: 'no' | 'yes'): { x: number; y: number } | null {
    return this.scene.hud.friendsSheet?.unfriendPlank(which) ?? null
  }

  /** A plank of the gift paper over the Bolsa (#195), while it is open. */
  giftButton(which: 'less' | 'more' | 'all' | 'send'): { x: number; y: number } | undefined {
    return this.scene.gifts.giftPaper?.buttonCentre(which)
  }

  /** The farmer's pin's middle on the screen while the farmer is off it. */
  farmerPinCentre(): { x: number; y: number } | undefined {
    return this.source().farmerPin.centre()
  }

  /** The garden sign (#139), what one taps to select it; undefined on a farm without one. */
  gardenSignCentre(garden: 'first' | 'second' = 'first'): { x: number; y: number } | undefined {
    return this.farm?.gardens[garden]?.signCentre()
  }

  /** Whether the garden's paid show is playing (the sign takes no tap then). */
  get gardenBusy(): boolean {
    return this.farm?.gardens.busy ?? false
  }

  /** The mailbox (#289): whether its flag and balloon say a letter waits, a letter on show. */
  get mailbox(): { letterWaits: boolean; sheetOpen: boolean; giftReady: boolean; giftWaits: boolean } {
    const mailbox = this.farm?.yard?.mailbox
    return {
      letterWaits: mailbox?.showsLetter ?? false,
      sheetOpen: mailbox?.sheetVisible ?? false,
      giftReady: mailbox?.giftReady ?? false,
      giftWaits: mailbox?.hasGift ?? false,
    }
  }

  /** The jar on the porch (#206): who waits in it, whether they are flying to the ring, what it says; none on a visit. */
  get porchJar(): PorchJarState | undefined {
    return this.farm?.yard?.jar?.state
  }

  /** Tio Cedinho's tour (#137): the step on show, whether the hand and the view show the way, the Pular button's middle. */
  get tour(): {
    step: string | undefined
    hand: boolean
    guidesView: boolean
    skip: { x: number; y: number } | undefined
  } {
    const tour = this.farm?.yard?.tour
    const guidesView = tour?.guidesView ?? false
    return { step: tour?.step, hand: tour?.handVisible ?? false, guidesView, skip: tour?.skipCentre() }
  }

  claimCentre() {
    return this.farm?.yard?.mailbox?.claimCentre()
  }

  get movePreview() {
    return this.farm?.editing.mover?.preview
  }
  doneButtonCentre(): { x: number; y: number } | undefined {
    return this.scene.chip.doneButtonCentre()
  }

  /** The tool chip's work area slot (#401): its centre (screen art px) and the shape it shows, or undefined. */
  areaSlot(): { x: number; y: number; shape: string } | undefined {
    const { chip } = this.scene
    const centre = chip.areaSlotCentre()
    const shape = chip.areaShown
    return centre && shape ? { ...centre, shape } : undefined
  }

  /** The cells of the area outlined on the ground ("u,v", skipped ones end in "-"), empty when none (#401). */
  get areaOutlined(): string {
    return this.farm?.hand.area?.outlined ?? ''
  }

  /** Whether the crop on a cell shows its thirst. */
  showsThirst(u: number, v: number): boolean {
    return this.farm?.field.crops.thirstyCells.includes(`${u},${v}`) ?? false
  }

  isLucky(u: number, v: number): boolean {
    return this.farm?.hand.touch.plots.isLucky(u, v) ?? false
  }

  isRipe(u: number, v: number): boolean {
    return this.farm?.field.plots?.isRipe(u, v) ?? false
  }

  /** The ground at a cell. */
  soilAt(u: number, v: number): { terrain: string | undefined; wet: boolean; water: SoilWater } {
    const { ground } = this.scene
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
    const { map, player, store, session } = this.scene
    const fishing = this.scene.fishing?.spot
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
