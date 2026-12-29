import { waitWords } from '../ui/duration'
import { FARM_COMMAND, FARM_REFUSAL, mealBlock, energyAt, isRodItem } from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { SHOP_TEXT } from '../constants/shop'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { GameAudio } from '../audio/GameAudio'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import { BonusBringer } from '../jar/BonusBringer'
import { listenForFriends } from '../net/FriendNotices'
import type { Box } from '../names/nameBox'
import { ownFarmerName } from '../net/ownFarmerName'
import { listenForVisits } from '../net/VisitNotices'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import { GiftFlow } from '../ui/friends/GiftFlow'
import { BagPanel } from '../ui/BagPanel'
import { BagFullNote } from '../ui/BagFullNote'
import { PaperNote } from '../ui/kit/PaperNote'
import { BAG_FULL_NOTE, BAG_TAB_ICON } from '../constants/ui'
import { toolTierIcon } from '../constants/wilds'
import { EnergyCostTag } from '../ui/EnergyCostTag'
import { FarmHud } from '../ui/FarmHud'
import { ToolChip } from '../ui/hud/ToolChip'
import { FloatingLabels } from '../ui/kit/FloatingLabels'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { Toast } from '../ui/kit/Toast'
import { Veil } from '../ui/kit/Veil'
import { LevelUpCelebration, type LevelUpGarden } from '../ui/levelUp/LevelUpCelebration'
import { StarReveal } from '../ui/StarReveal'
import { TakenOverPanel } from '../ui/TakenOverPanel'
import { tellGear } from '../fishing/GearSwitch'
import { createFarmBagViews, type BagWhistle, type PlaceAction, type FarmBagViews } from './bagViews'
import { FarmFeel } from './FarmFeel'
import type { FarmSession } from './FarmSession'
import type { ScreenSpace } from './ScreenSpace'

export interface FarmUiParts {
  fishingBusy: () => boolean
  interiorBusy: () => boolean
  session: FarmSession
  store: PlayerStore
  room: Room | undefined
  feedback: GameFeedback
  space: ScreenSpace
  player: Player
  bubbles: ActionBubbles
  /** What hangs over the ground for a finger now: the queue's numbers, open bubbles (world px). */
  targets: () => readonly Box[]
  /** The tool chip's check (or a tap where the tool can never work) puts the tool away. */
  putToolAway: () => void
  /** Plantar takes the selected seed into the hand. */
  holdSeed: (id: string) => void
  holdRod: () => void
  placeAction: PlaceAction
  /** The tool chip's area slot (#401): a tap steps the shape, a long press opens the fan. */
  areaTap: () => void
  areaHold: (centreX: number, chipTop: number) => void
  /** "Jogar aqui" on the taken-over panel: play this farm again from this tab. */
  restart: () => void
  /** The horse's whistle (#888). */
  whistle: BagWhistle
  /** The garden gate's sign, once made (the level-up's "Horta maior" flies to it, #140). */
  garden: () => LevelUpGarden | undefined
}

/** The farm's screen-fixed interface: the HUD, the tool chip, the bag, notices, the level-up show and their feedback. */
export class FarmUi {
  readonly audio: GameAudio
  readonly hud: FarmHud
  readonly chip: ToolChip
  readonly costTag: EnergyCostTag
  readonly bagViews: FarmBagViews
  readonly bag: BagPanel
  /** Presentear from the friends list (#195): the Bolsa's gift tab and paper. */
  readonly gifts: GiftFlow
  readonly toast: Toast
  readonly veil: Veil
  readonly takenOver: TakenOverPanel
  readonly levelUp: LevelUpCelebration
  /** Icons flying across the screen (harvests into the bag, coins into the réis). */
  readonly flying: FlyingIcons
  /** Words rising from where something happened ("+12 XP", "-2", a price paid). */
  readonly labels: FloatingLabels

  constructor(scene: Phaser.Scene, parts: FarmUiParts) {
    const { session, store, room, feedback, space, player, bubbles } = parts
    this.chip = new ToolChip(scene, parts.putToolAway, { tap: parts.areaTap, hold: parts.areaHold })
    this.gifts = new GiftFlow({
      scene: scene,
      bag: () => this.bag,
      doc: () => store.doc,
      now: () => store.now(),
      toast: () => this.toast,
      play: (id) => this.audio.play(id),
    })
    this.hud = new FarmHud(scene, store, {
      room,
      causos: { player, blocked: () => this.bag.isOpen, indoors: parts.interiorBusy },
      panelsBlocked: parts.fishingBusy,
      playerName: () => ownFarmerName(room),
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
      onMenuOpen: () => {
        this.bag.close()
        bubbles.close()
      },
      gift: (name) => this.gifts.start(name),
    })
    const targets = () => space.boxesToScreen(parts.targets())
    this.costTag = new EnergyCostTag(scene, targets)
    this.audio = new GameAudio(scene)
    this.bagViews = createFarmBagViews(
      session,
      (id) => this.audio.play(id),
      () => this.toast.show(BAG_FULL_NOTE.text, BAG_TAB_ICON.bag),
      {
        holdSeed: (id) => parts.holdSeed(id),
        equip: (itemId) => {
          const { refusal } = session.run({ type: FARM_COMMAND.equipFishingGear, itemId })
          if (!refusal && isRodItem(itemId)) parts.holdRod()
          tellGear({ store, bag: this.bag, toast: this.toast, audio: this.audio }, itemId, !!refusal)
        },
        place: parts.placeAction,
        onLockedSeed: (level, seedId) => this.toast.show(SHOP_TEXT.plantLocked(level), seedId),
        whistle: parts.whistle,
        eat: (product, quality) => {
          const now = store.now()
          const blocked = mealBlock(store.doc, now)
          if (blocked === FARM_REFUSAL.satisfied) {
            this.toast.showCooldown(
              'Saciedade restante',
              waitWords(store.doc.satisfiedUntil - now),
              store.doc.lastMeal ?? product,
            )
            return
          }
          if (blocked === FARM_REFUSAL.fullEnergy) {
            this.toast.show('Energia cheia', 'energia')
            return
          }
          const before = energyAt(store.doc.energy, now)
          const { refusal } = session.run({ type: FARM_COMMAND.comerFornada, product, quality })
          this.audio.play(refusal ? SOUND.denied : SOUND.itemIn)
          if (!refusal)
            this.toast.show(
              '+' + (Math.floor(store.doc.energy.current) - Math.floor(before)) + ' de energia',
              'energia',
            )
        },
      },
    )
    this.bag = new BagPanel(scene, this.bagViews.bag, (id) => this.audio.play(id), store, parts.fishingBusy)
    this.toast = new Toast(scene)
    listenForFriends(
      scene,
      room,
      (text, icon) => this.hud.notify(this.toast, text, icon),
      (id) => this.audio.play(id),
    )
    listenForVisits(
      room,
      (text, icon) => this.hud.notify(this.toast, text, icon),
      (id) => this.audio.play(id),
    )
    this.flying = new FlyingIcons(scene)
    this.labels = new FloatingLabels(scene)
    this.veil = new Veil(scene)
    // Playing here again takes a new seat, which ends the other tab's.
    this.takenOver = new TakenOverPanel(scene, parts.restart)
    this.levelUp = new LevelUpCelebration(scene, {
      now: () => store.now(),
      hud: this.hud,
      bag: this.bag,
      audio: this.audio,
      farmerFeet: () => space.toScreen(player.sprite),
      hopFarmer: (look) => player.hop(look),
      raiseFarmer: (depth) => player.setRaised(depth),
      garden: parts.garden,
    })
    new FarmFeel(feedback, {
      flying: this.flying,
      labels: this.labels,
      stars: new StarReveal(scene),
      bonusBringer: new BonusBringer(scene, () => this.hud.isNight),
      levelUp: this.levelUp,
      toast: this.toast,
      hud: this.hud,
      bag: this.bag,
      bagFullNote: new BagFullNote(scene),
      toolNote: new PaperNote(scene, true),
      audio: this.audio,
      canIcon: () => toolTierIcon('regador', store.doc.tools.tiers.regador),
      screen: () => ({ width: scene.scale.width, height: scene.scale.height }),
      farmer: () => space.farmerOnScreen(),
      targets,
      payoutFrom: () => space.payoutFrom(),
    })
  }
}
