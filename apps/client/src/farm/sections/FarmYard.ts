import {
  FARM_PIECE,
  GROUND_TERRAIN,
  RARE_ID,
  fieldZoneOrigin,
  invitationReady,
  worldToTile,
  vec2,
  type PlayerDoc,
  type Vec2,
} from '@ff2/shared'
import { NEST_NOTICE } from '../../constants/edit'
import { EFFECT } from '../../constants/effects'
import { NPC_TALK_OVER_BAG } from '../../constants/village'
import { PorchJar } from '../../jar/PorchJar'
import { ownFarmerName } from '../../net/ownFarmerName'
import { fixtureNamed } from '../../scenes/base/fixture'
import { CedinhoTour, SKIP_TOUR_COMMAND } from '../CedinhoTour'
import { ChestGrowth } from '../ChestGrowth'
import { DaniloOnFarm } from '../DaniloOnFarm'
import { DogNameSheet } from '../DogNameSheet'
import { OnFirstOpen } from '../../ui/window/OnFirstOpen'
import { FarmChest } from '../FarmChest'
import { FarmMailbox } from '../FarmMailbox'
import { GateInvitation } from '../GateInvitation'
import { Werewolf } from '../Werewolf'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'
import { farmEntrance } from './farmGate'

/** Who comes by the yard and what waits in it: Danilo, the mailbox, the Baú, the porch jar, the first-day tour, the guests. */
export class FarmYard {
  /** Danilo's midnight round, his lines and his note. */
  readonly danilo: DaniloOnFarm
  /** Tio Cedinho's first-day tour (#137), on the owner's farm only. */
  readonly tour: CedinhoTour | undefined
  /** The jar on the porch with the hours away (#206); a visitor sees it empty. */
  readonly jar: PorchJar | undefined
  /** The mailbox and its letters (#289), on the owner's farm only: visitors see it with its flag down. */
  readonly mailbox: FarmMailbox | undefined
  /** The owner's Baú beside the house (#410). */
  readonly chest: FarmChest | undefined
  readonly chestGrowth: ChestGrowth | undefined
  invitation: GateInvitation | undefined
  readonly dogNameSheet: OnFirstOpen<DogNameSheet>
  private werewolf: Werewolf | undefined

  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    const { session, remote, toast } = scene
    this.danilo = this.makeDanilo()
    remote.keepNamesOff(this.danilo)
    session.on('paid', (reis) => this.danilo.paid(reis))
    session.on('nested', () => toast.show(NEST_NOTICE, RARE_ID.nest))
    if (session.canWork) this.tour = this.makeTour()
    this.jar = this.makeJar()
    this.dogNameSheet = new OnFirstOpen(() => new DogNameSheet(scene, scene.session, scene.ui))
    if (!session.canWork) return
    this.mailbox = this.makeMailbox()
    this.chest = this.makeChest()
    this.chestGrowth = this.makeChestGrowth(this.chest)
  }

  start(): void {
    const { scene, farm } = this
    if (scene.session.canWork)
      this.werewolf = new Werewolf(scene, scene.room!, scene.map, scene.pieceImages, farm.clearing!.wilds, scene.audio)
  }

  close(): void {
    this.danilo.destroy()
    this.mailbox?.destroy()
  }

  nameDog(): void {
    this.dogNameSheet.get().show()
  }

  /** Now and then: the tour moves on, and an invitation may be on its way. */
  refresh(now: number): void {
    const { scene } = this
    const { session, room, store, audio } = scene
    if (!this.invitation && session.canWork && room && invitationReady(store.doc, now))
      this.invitation = new GateInvitation(scene, farmEntrance(scene.map), room, store.doc, (id) => audio.play(id))
    this.tour?.refresh(now)
  }

  update(deltaMs: number): void {
    this.danilo.update()
    this.jar?.update()
    // Coming home, what the porch jar has to show comes first (#206).
    if (this.scene.hasArrived && !this.jar?.takesStage) this.tour?.start()
    this.tour?.update(deltaMs)
  }

  /** The guests who come up to the farmer, while nothing goes on out here. */
  greet(deltaMs: number, feet: readonly Vec2[]): void {
    const { player, store, toast } = this.scene
    const isQuiet = this.farm.isQuietOutside
    if (isQuiet && !player.isMoving) this.invitation?.update(player.position, toast)
    this.werewolf?.update(store.now(), store.doc, feet, deltaMs, isQuiet && !store.doc.energy.sleep)
  }

  private makeDanilo(): DaniloOnFarm {
    const { scene, farm } = this
    const { audio, feel, session, effects, lighting } = scene
    const ofOwner = <T>(read: (doc: PlayerDoc) => T, none: T): T => (session.canWork ? read(session.store.doc) : none)
    return new DaniloOnFarm(scene, scene.room!, {
      boxBottom: () => scene.freeBand().bottom - NPC_TALK_OVER_BAG,
      play: (id, semitones, gain) => audio.play(id, semitones, gain),
      pay: (reis, from, afterMs) => feel.feedback.emit('paid', { reis, from, afterMs }),
      payout: () => ofOwner((doc) => doc.shipping.lastPayout, null),
      readNote: () => session.run({ type: 'readNote' }),
      theftLines: () => ofOwner((doc) => doc.steal.robbed, []),
      luckLines: () => ofOwner((doc) => doc.luck.whileAway, []),
      isOutdoors: () => farm.isOutdoors,
      readThefts: () => session.run({ type: 'readThefts' }),
      box: fixtureNamed(scene, FARM_PIECE.shippingBox)?.image,
      toScreen: (world) => feel.space.toScreen(world),
      dust: (at) => {
        const tile = worldToTile(at.x, at.y, vec2())
        effects.playAtPoint(EFFECT.dust, tile.x, tile.y)
      },
      carryLights: (target, lights) => lighting.carryLights(target, lights),
    })
  }

  /** Tio Cedinho steps aside while a sheet, a menu, a show or Danilo holds the screen. */
  private makeTour(): CedinhoTour | undefined {
    const { scene, farm } = this
    const { map, store, ground, session, audio, player, walker } = scene
    const fieldOrigin = fieldZoneOrigin(map)
    if (!fieldOrigin) return undefined
    // Ana only teaches the first cast. Keep Cedinho quiet through later casts and between them, too.
    const isFishing = () => !!(scene.fishing?.ownsTap || scene.fishing?.isRodHeld)
    return new CedinhoTour({
      scene,
      store,
      fieldOrigin,
      isTilled: (u, v) => ground.terrainOf(u, v) === GROUND_TERRAIN.tilled,
      piece: (name) => {
        const foot = map.pieces.find(({ piece }) => piece === name)?.position
        const image = scene.pieceImages.find((candidate) => candidate.name === name)
        return foot && image ? { foot, image } : undefined
      },
      farmerFoot: () => player.sprite,
      hudBottomRowTop: () => Math.min(scene.voice.top, scene.chip.top ?? Infinity),
      skip: () => session.run(SKIP_TOUR_COMMAND),
      play: (id, semitones, gain) => {
        if (!isFishing()) audio.play(id, semitones, gain)
      },
      quiet: () => farm.isScreenHeld || isFishing() || (this.jar?.takesStage ?? false),
      view: {
        lookAt: (x, y, ms) => walker.lookAt(x, y, ms),
        recentre: () => walker.recentre(),
        viewFollows: () => walker.viewFollows,
        farmerBusy: () => farm.isStopped || !farm.isOutdoors || player.isMoving || scene.queue.chores.isBusy,
      },
    })
  }

  /** The jar opens once its owner is out in the yard with nothing else going on. */
  private makeJar(): PorchJar | undefined {
    const { scene, farm } = this
    const { lighting, session, hud, audio, player, feel } = scene
    const house = fixtureNamed(scene, FARM_PIECE.house)?.image
    if (!house) return undefined
    if (!session.canWork) return new PorchJar({ scene, house, lighting })
    const isQuiet = () =>
      scene.hasArrived && !farm.isScreenHeld && !farm.isStopped && !this.mailbox?.isOpen && !scene.fishing?.ownsTap
    return new PorchJar({
      scene,
      house,
      lighting,
      owner: {
        session,
        hud,
        audio,
        player,
        space: feel.space,
        outdoors: () => farm.isOutdoors,
        quiet: isQuiet,
      },
    })
  }

  private makeMailbox(): FarmMailbox {
    const { scene } = this
    const { session, store, bag, feel, audio } = scene
    return new FarmMailbox({
      scene,
      session,
      store,
      image: fixtureNamed(scene, FARM_PIECE.mailbox)?.image,
      bag,
      toScreen: (world) => feel.space.toScreen(world),
      bagFull: (screenX, screenY) => feel.feedback.emit('bagFull', { screenX, screenY }),
      playerName: () => ownFarmerName(scene.room),
      play: (id) => audio.play(id),
    })
  }

  private makeChest(): FarmChest {
    const { scene } = this
    const { session, bag, toast, feel, audio } = scene
    return new FarmChest({
      scene,
      session,
      bag,
      toast,
      flying: feel.flying,
      image: fixtureNamed(scene, FARM_PIECE.chest)?.image,
      play: (id, semitones) => audio.play(id, semitones),
    })
  }

  private makeChestGrowth(chest: FarmChest): ChestGrowth | undefined {
    const { scene } = this
    const { session, hud, feel, effects, toast, audio } = scene
    const image = fixtureNamed(scene, FARM_PIECE.chest)?.image
    if (!image) return undefined
    return new ChestGrowth({
      scene,
      session,
      hud,
      flying: feel.flying,
      effects,
      toast,
      image,
      toScreen: (world) => feel.space.toScreen(world),
      play: (id, semitones) => audio.play(id, semitones),
      raiseLid: () => chest.raiseLid(),
    })
  }
}
