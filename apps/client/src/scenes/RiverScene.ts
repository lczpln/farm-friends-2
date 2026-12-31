import { TidalPath } from '../world/brejo/TidalPath'
import { fireflyBank, landscape, cutThreshold, marshWater, deckRise, type Place } from '../world/brejo/land'
import { ClinicVisit } from '../world/brejo/ClinicVisit'
import { indoors } from '../world/brejo/Clinic'
import { weatherKindOf } from '../world/weatherLook'
import { CLINIC_VIEW, ROOM_LAYER } from '../constants/interiors'
import {
  BREJO_MSG,
  BREJO_SPOT,
  RIVER_SPOT,
  brejoTideAt,
  marshDoor,
  RIVER_NAME,
  RIVER_SPAWN,
  RIVER_WITNESS,
  expectsShoal,
  MAP_ID,
  ZONE_KIND,
  needsFishingLesson,
  doorAt,
  doorCentre,
  FARM_MSG,
  tileToWorld,
  vec2,
  worldToTile,
  type CharacterLook,
  type CorrectMessage,
  type DocMessage,
  type GameMap,
  type MapDoor,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { createRiverFeedback } from '../farm/riverFeedback'
import Phaser from 'phaser'
import { isNightMinute, musicAt } from '../audio/PlaceSoundscape'
import { GameAudio } from '../audio/GameAudio'
import { WeatherSounds } from '../audio/WeatherSounds'
import { GROUND_TILESET_TEXTURE_KEY } from '../constants/assets'
import { BREJO_MUSIC, ORDER_VOICE, RIVER_MUSIC, SOUND } from '../constants/audio'
import { BRIDGE_PIECES } from '../constants/depth'
import { FARM_REFRESH_MS } from '../constants/farm'

import { SceneChores } from '../chores/SceneChores'
import { ACTION_KEYS } from '../constants/input'
import { ACTION } from '../constants/interaction'
import { watchMapRoom, type ConnectionWatch } from '../net/watchMapRoom'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { SCENE_KEY } from '../constants/scenes'
import { TRAIL_UI_SOUNDS } from '../constants/trail'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { ACUPUNCTURE_SOUNDS } from '../constants/clinic'
import { DebugOverlay } from '../debug/DebugOverlay'
import { DEBUG_HOUR, DEBUG_SKY } from '../debug/debugFlags'
import { reportClientError } from '../debug/errorReporter'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { heldToolsKey } from '../entities/heldTools'
import { Player } from '../entities/Player'
import { createBagView } from '../farm/bagViews'
import { SceneReactions } from '../reactions/SceneReactions'
import { mapMeals } from '../farm/mapMeals'
import type { MealTime } from '../farm/MealTime'
import { swallowInSession } from '../farm/swallow'
import { equipAtWater } from '../fishing/GearSwitch'
import { SceneHorses, whistleOf } from '../horses/SceneHorses'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForFishingTaps } from '../fishing/fishingTaps'
import { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { ClockSync } from '../net/ClockSync'
import { listenForFriends } from '../net/FriendNotices'
import { joinRiverRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { reloadIfJoinRequiresEntry } from '../net/outdatedClient'
import { ownFarmer } from '../net/ownFarmer'
import { ownFarmerName } from '../net/ownFarmerName'
import { parseLook } from '../net/parseLook'
import { PositionReporter } from '../net/PositionReporter'
import { sendIfOpen } from '../net/sendIfOpen'
import { requestTravel } from '../net/requestTravel'
import { waitForDoc } from '../net/roomLoad'
import { GameClock } from '../state/GameClock'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import { clinicCyclesOf, RemoteFarmers, riverCyclesOf } from '../net/RemoteFarmers'
import { showPlaceSign } from '../ui/PlaceSign'
import { XpTally } from '../farm/XpTally'
import { FishingLesson } from '../fishing/FishingLesson'
import { FishingSpot } from '../fishing/FishingSpot'
import { RodInHand } from '../fishing/RodInHand'
import { goFishing } from '../fishing/goFishing'
import { bobberSpot, fishingStand } from '../fishing/fishingStand'
import { OthersFishing } from '../fishing/OthersFishing'
import { RiverSession } from '../net/RiverSession'
import { HomePin } from '../trail/HomePin'
import { BagPanel } from '../ui/BagPanel'
import { FarmHud } from '../ui/FarmHud'
import { ToolChip } from '../ui/hud/ToolChip'
import { FarmerPin } from '../ui/FarmerPin'

import { GiftFlow } from '../ui/friends/GiftFlow'
import { SceneVoice } from '../voice/SceneVoice'
import { Toast } from '../ui/kit/Toast'
import { MapLoading, type MapSplash } from '../ui/MapLoading'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { bridgeRise } from '../world/bridgeDeck'
import { AmbientLife } from '../world/AmbientLife'
import { showPandoraShoal } from '../world/PandoraShoal'
import { FarmerGhost } from '../world/FarmerGhost'
import { GrassBends } from '../world/GrassBends'
import { GroundLayer } from '../world/GroundLayer'
import type { GroundShadows } from '../world/GroundShadows'
import { OcclusionCutout } from '../world/OcclusionCutout'
import { OcclusionFade } from '../world/OcclusionFade'
import { createPieceLayer } from '../world/PieceLayer'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { SkyWatch } from '../world/SkyWatch'
import { doorOfTarget, fadeToMap, sceneOfMap } from '../world/travel'
import { litGroundOfMap, worldBoundsOf } from '../world/worldBounds'
import { PaintedWater } from '../world/water/PaintedWater'
import { Weather } from '../world/Weather'
import { WorldLighting } from '../world/WorldLighting'
import { WorldWalker } from '../world/WorldWalker'
interface Arrival {
  doc: DocMessage
  x: number
  y: number
  look: CharacterLook
}

const RIVER_ACTIONS: ReadonlySet<string> = new Set([
  ACTION.walk,
  ACTION.travel,
  ACTION.mount,
  ACTION.dismount,
  ACTION.fish,
  ACTION.gather,
  ACTION.dropChore,
  ACTION.enter,
  ACTION.talk,
  ACTION.acupuncture,
])

/**
 * The Rio da estrada (#275): the public river past the farm's repaired bridge. Everyone on it walks and fishes side
 * by side; the fishing is the farm's own (FishingSpot), on the player's own doc at the public spot, and a fish someone
 * else fights and lands is seen by everyone (OthersFishing). The way back over the bridge leads home.
 */
export class RiverScene extends Phaser.Scene {
  private approach: TidalPath | undefined
  private clinic: ClinicVisit | undefined
  private get blocked() {
    return !!this.approach?.blocked || !!this.clinic?.blocked || this.leaving
  }
  private map!: GameMap
  private connection?: ConnectionWatch
  private room: Room | undefined
  private store!: PlayerStore
  private player!: Player
  private walker: WorldWalker | undefined
  private reporter!: PositionReporter
  /** Only by the road's river: no horse goes into the marsh nor the clinic (#888). */
  private horses: SceneHorses | undefined
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  /** What the farmer was told to do, where there are things to pick (the Brejo). */
  private queue: SceneChores | undefined
  private pan!: CameraPan
  private hud!: FarmHud
  private farmerPin!: FarmerPin
  private homePin: HomePin | undefined
  private bag!: BagPanel
  private gifts!: GiftFlow
  private toast!: Toast
  private occlusion!: OcclusionFade
  private farmerGhost!: FarmerGhost
  private lighting!: WorldLighting
  private water: PaintedWater | undefined
  /** The sky over the river's own cell (#304), heard from the moment the seat is taken. */
  private sky: SkyWatch | undefined
  private weather!: Weather
  private weatherSounds!: WeatherSounds
  private ambient!: AmbientLife
  private grass!: GrassBends
  private readonly grassFeet: Vec2[] = []
  private shadows!: GroundShadows
  private audio!: GameAudio
  private remote!: RemoteFarmers
  private voice!: SceneVoice
  private session!: RiverSession
  private fishing!: FishingSpot
  private chip!: ToolChip
  private rod!: RodInHand
  private feedback!: GameFeedback
  private othersFishing!: OthersFishing
  /** Set once the room let the player through a door: its closing is then expected. */
  private meals?: MealTime
  private reactions?: SceneReactions
  private leaving = false
  private loading!: MapLoading

  constructor(private readonly place: Place = 'rio') {
    super(place === 'rio' ? SCENE_KEY.river : place === 'brejo' ? SCENE_KEY.brejo : SCENE_KEY.clinic)
  }

  create(data?: { splash?: MapSplash }): void {
    this.connection = undefined
    this.approach = undefined
    this.clinic = undefined
    this.queue = undefined
    this.input.enabled = true
    this.homePin = undefined
    this.leaving = false
    this.walker = undefined
    this.meals = undefined
    this.loading = new MapLoading(this, data?.splash)
    void this.connect()
  }

  /** Joins a copy of the river's room, then lays the river behind the loading hen. */
  private async connect(): Promise<void> {
    const loading = this.loading
    let room: Room | undefined
    let sync: ClockSync | undefined
    let arrival: Arrival
    let clock: GameClock
    let ready = false
    let rescued = false
    try {
      const joined = await joinRiverRoom(this.place)
      // The server says the player is not on the river (e.g. they went home in another tab).
      if (joined.onMap) {
        this.scene.start(sceneOfMap(joined.onMap), { splash: loading.splash })
        return
      }
      loading.reached('joined')
      room = joined.room
      // A stone can go under between reserving a place and seeing the river.
      onRoomMessage(room, BREJO_MSG.rescued, () => {
        if (!ready) rescued = true
        else if (room === this.room) this.approach?.rescue()
      })
      this.sky = new SkyWatch(room, DEBUG_SKY)
      clock = new GameClock()
      sync = new ClockSync(room, clock)
      const [me, first] = await Promise.all([ownFarmer(room), waitForDoc(room)])
      arrival = { doc: first, x: me.x, y: me.y, look: parseLook(me.look) }
    } catch (error) {
      sync?.stop()
      void room?.leave()
      if (reloadIfJoinRequiresEntry(error, this, loading)) return
      console.error('[rio] could not join the river room', error)
      loading.offline()
      this.time.delayedCall(RECONNECT_AFTER_MS, () => {
        loading.retrying()
        void this.connect()
      })
      return
    }
    if (loading !== this.loading || !this.scene.isActive()) {
      sync.stop()
      void room.leave()
      return
    }
    if (this.place !== 'clinica' && (rescued || arrival.doc.doc.location.mapId === MAP_ID.clinic)) {
      sync.stop()
      void room.leave()
      this.scene.start(sceneOfMap(MAP_ID.clinic), { splash: loading.splash })
      return
    }
    loading.reached('doc')
    this.room = room
    sync.seed(arrival.doc.serverTime)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      sync.stop()
      void room.leave()
      this.room = undefined
    })
    this.build(arrival, clock, sync)
    this.connection = watchMapRoom(
      this,
      room,
      this.toast,
      () => this.leaving || !!this.approach?.drowning || room !== this.room,
    )
    loading.built(this.connection)
    await Promise.all([this.player.waitForLook(loading), this.clinic?.waitForLook(loading)])
    if (loading !== this.loading || !this.scene.isActive()) return
    loading.finish(
      () => {
        if (this.clinic) showPlaceSign(this, 'clinica', 'Clínica do Wilso')
        else if (this.place === 'brejo') showPlaceSign(this, 'brejo', 'Brejo do Sapo')
        else showPlaceSign(this, 'river', RIVER_NAME)
        this.hud.arrived()
        if (this.clinic && !this.store.doc.rescue) this.audio.play(SOUND.doorClose)
        ready = true
        if (rescued) this.approach?.rescue()
        else this.approach?.arrive()
        this.clinic?.arrive({
          room: room!,
          player: this.player,
          walker: this.walker!,
          remote: this.remote,
          body: arrival.look.body,
          audio: this.audio,
          store: this.store,
          hud: this.hud,
          reportPosition: () => this.reportPosition(),
          bottom: () => this.voice.top,
        })
        const bridge = this.map.spawns.get(RIVER_SPAWN.fromFarm)
        if (bridge && expectsShoal(this.store.doc, bridge)) {
          this.audio.load([SOUND.cat])
          showPandoraShoal(this, bridge, this.audio, () => {
            if (!this.bag.isOpen && !this.hud.isMenuOpen && !this.leaving) sendIfOpen(room, RIVER_WITNESS)
          })
        }
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  private build(arrival: Arrival, clock: GameClock, sync: ClockSync): void {
    const room = this.room!
    const marsh = this.place === 'brejo',
      clinic = this.place === 'clinica'
    const { key, map, ground } = landscape(this, this.place, brejoTideAt(clock.now()))
    this.map = map
    this.reporter = new PositionReporter(room)
    this.session = new RiverSession(
      room,
      clock,
      sync,
      this.reporter,
      arrival.doc,
      ground,
      marsh ? BREJO_SPOT : RIVER_SPOT,
    )
    this.store = this.session.store
    const home = this.map.doors.find((door) => door.targetMap === MAP_ID.farm)
    const groundLayer = new GroundLayer(this, key, ground, GROUND_TILESET_TEXTURE_KEY, marsh ? marshDoor : undefined)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, worldBoundsOf(this.map))
    if (clinic) {
      indoors(groundLayer, pieceImages)
      this.clinic = new ClinicVisit(this, map, pieceImages, this.store.doc.rescue)
      this.cameras.main.setBackgroundColor('#241826')
    }
    this.shadows = shadows
    this.lighting = new WorldLighting(this, litGroundOfMap(this.map, ground), DEBUG_HOUR)
    this.lighting.addPieceLights(pieceImages)
    if (clinic)
      this.lighting.setInterior([
        this.lighting.addLight(49, 80, 'lantern'),
        this.lighting.addLight(-69, 30, 'lanternGround'),
      ])
    this.ambient = new AmbientLife(this, pieceImages, marsh ? { bank: fireflyBank } : undefined)
    this.grass = new GrassBends(this, pieceImages)
    this.weather = new Weather({
      scene: this,
      sky: this.sky!,
      pieces: pieceImages,
      lighting: this.lighting,
      ambient: this.ambient,
      ground: groundLayer,
    })
    this.water = clinic
      ? undefined
      : PaintedWater.over(
          this,
          groundLayer,
          this.lighting,
          () => this.fishing?.float ?? this.othersFishing?.float,
          marsh ? marshWater : undefined,
          cutThreshold(groundLayer, marsh),
        )
    this.player = new Player(
      this,
      vec2(arrival.x, arrival.y),
      this.map.collision,
      arrival.look,
      this.store.doc.tools.tiers,
    )
    this.store.watch(
      (doc) => heldToolsKey(doc.tools.tiers),
      () => this.player.wearTools(this.store.doc.tools.tiers),
    )
    this.lighting.carry(this.player.sprite)
    this.occlusion = new OcclusionFade(clinic ? [] : pieceImages, pieceCoversPoint, new OcclusionCutout(this))
    this.farmerGhost = new FarmerGhost(this, this.player.sprite)
    this.remote = new RemoteFarmers(this, room, {
      audio: () => this.audio,
      ear: () => this.player.position,
      cyclesOf: clinic ? clinicCyclesOf : riverCyclesOf,
      hideOthers: () => !!this.approach?.drowning || !!this.clinic?.isPrivate,
      hides: (view) => !!this.approach?.hides(view),
      gestureOf: (id) => this.othersFishing.gestureOf(id),
    })
    this.remote.keepNamesOff(this.player)
    this.player.groundRise = this.remote.groundRise = marsh ? () => deckRise : bridgeRise(this.map)
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (at) => {
      this.reporter.corrected(at)
      this.walker?.putBack(at)
    })
    this.interactions = new Interactions(this.map, pieceImages)
    const bridge = pieceImages[this.map.pieces.findIndex((piece) => BRIDGE_PIECES.has(piece.piece))]
    if (home && bridge) this.interactions.addGate(home, bridge)
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.onAction(choice),
      onRefuse: (choice) => {
        this.bubbles.close()
        this.clinic?.care?.refuse(choice)
      },
      topInset: () => this.hud.bottom,
    })
    this.audio = new GameAudio(this)
    this.weatherSounds = new WeatherSounds(this, this.audio, this.sky!)
    this.weather.onLightning((distance) => this.weatherSounds.thunder(distance))
    this.audio.load([
      ...TRAIL_UI_SOUNDS,
      ...(clinic ? [ORDER_VOICE.wilso.id, SOUND.doorClose, SOUND.coin, ...ACUPUNCTURE_SOUNDS] : []),
      ...(marsh ? [SOUND.harvest, 'canto_sapo'] : []),
      SOUND.bobberSplash,
      SOUND.toolTaken,
      SOUND.toolStowed,
      ...WeatherSounds.soundIds(),
    ])
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())
    if (!this.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(this, PAPER_PANEL_KEY)
    this.gifts = new GiftFlow({
      scene: this,
      bag: () => this.bag,
      doc: () => this.store.doc,
      now: () => this.store.now(),
      hud: () => this.hud,
      toast: () => this.toast,
      play: (id) => this.audio.play(id),
    })
    const fishingBusy = () => this.blocked || !!this.fishing?.ownsTap
    this.hud = new FarmHud(this, this.store, {
      room,
      causos: { player: this.player, blocked: () => this.bag.isOpen },
      panelsBlocked: fishingBusy,
      playerName: () => ownFarmerName(this.room),
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
      onMenuOpen: () => {
        this.bag.close()
        this.bubbles.close()
      },
      gift: (name) => this.gifts.start(name),
    })
    this.hud.updateTheftNews(this.store.now())
    this.bag = new BagPanel(
      this,
      [
        createBagView(this.store.doc, {
          ...(!clinic && {
            equip: (id) =>
              equipAtWater(this.session, this.rod, id, {
                store: this.store,
                bag: this.bag,
                toast: this.toast,
                audio: this.audio,
              }),
          }),
          eat: (dish, quality) => this.meals?.eat(dish, quality),
          now: () => this.store.now(),
          whistle: whistleOf(() => this.horses),
        }),
      ],
      (id) => this.audio.play(id),
      this.store,
      fishingBusy,
    )
    this.toast = new Toast(this)
    this.voice = new SceneVoice(this, {
      playerId: this.store.doc.id,
      room,
      farmers: this.remote,
      hud: this.hud,
      bag: this.bag,
      toast: this.toast,
      audio: this.audio,
    })
    listenForFriends(
      this,
      room,
      (text, icon) => this.hud.notify(this.toast, text, icon),
      (id) => this.audio.play(id),
    )
    this.time.addEvent({
      delay: FARM_REFRESH_MS,
      loop: true,
      callback: () => {
        this.hud.updateEnergy(this.store.now())
        this.hud.updateTheftNews(this.store.now())
        this.meals?.refresh()
      },
    })

    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    this.walker = new WorldWalker(this, this.player, this.map.collision, keyboard, () => {
      this.fishing.cancel()
      this.queue?.chores.clear()
    })
    if (clinic) {
      this.walker.changeArea(map.collision, ROOM_LAYER.walkTarget)
      this.walker.frameRoom(CLINIC_VIEW)
    }
    this.walker.snapCamera()
    const walker = this.walker
    // The map's own collision opens over the stones with the tide (TidalPath); a horse stays on the banks.
    const banks = this.map.collision
    this.horses =
      this.place === 'rio'
        ? new SceneHorses(this, {
            room,
            store: this.store,
            player: this.player,
            others: this.remote,
            walker,
            interactions: this.interactions,
            terrain: ground,
            ground: () => ({ grid: banks }),
            report: () => this.reportPosition(),
            audio: this.audio,
            bag: this.bag,
            map: this.map,
            area: MAP_ID.river,
            dropWork: () => this.queue?.chores.clear(),
          })
        : undefined
    this.reactions = new SceneReactions(this, {
      room,
      player: this.player,
      others: this.remote,
      interactions: this.interactions,
      bubbles: this.bubbles,
      audio: () => this.audio,
    })
    this.meals = mapMeals({
      scene: this,
      map: this.map,
      swallow: swallowInSession(this.session),
      store: this.store,
      player: this.player,
      walker,
      audio: this.audio,
      hud: this.hud,
      bag: this.bag,
      toast: this.toast,
      horses: this.horses,
      isBusy: () => this.blocked,
      putWorkDown: () => this.approach?.finds?.putDown(),
    })
    this.farmerPin = new FarmerPin(
      this,
      this.player.sprite,
      () => ({ top: this.hud.bottom, bottom: this.bottomTop }),
      () => {
        this.audio.play(SOUND.tap)
        walker.recentre()
      },
    )
    const { feedback, space } = createRiverFeedback(this, {
      map: this.map,
      player: this.player,
      store: this.store,
      hud: this.hud,
      bag: this.bag,
      toast: this.toast,
      audio: this.audio,
      targets: () => this.queue?.targets ?? [],
    })
    this.feedback = feedback
    this.chip = new ToolChip(this, () => this.putRodAway())
    this.rod = new RodInHand({
      map: this.map,
      doc: () => this.store.doc,
      player: this.player,
      chip: this.chip,
      cast: (water) => this.goFish(water),
      putAway: () => this.putRodAway(),
      makeRoom: () => {
        this.bag.close()
        this.bubbles.close()
      },
    })
    const lesson =
      needsFishingLesson(this.store.doc) && this.map.zones.some((zone) => zone.kind === ZONE_KIND.water)
        ? new FishingLesson(
            this,
            this.store.doc.look.body,
            () => this.voice.top,
            (id, pitch, gain) => this.audio.play(id, pitch, gain),
          )
        : undefined
    this.fishing = new FishingSpot(this, this.session, this.toast, {
      lesson,
      closePanels: () => {
        this.bag.close()
        this.hud.closeMenu()
      },
      spent: (energy, at) => feedback.emit('worked', { energy, screenX: at.x, screenY: at.y }),
      hooked: () => sendIfOpen(room, FARM_MSG.hooked),
      landed: (itemId, from) => {
        feedback.emit('harvested', { itemId, qty: 1, screenX: from.x, screenY: from.y })
      },
      play: (id, pitch) => this.audio.play(id, pitch),
      toScreen: (world) => space.toScreen(world),
      noEnergy: () => feedback.emit('noEnergy', {}),
      bagFull: () => {
        const farmer = space.farmerOnScreen()
        feedback.emit('bagFull', { screenX: farmer.x, screenY: farmer.headTop })
      },
      xp: new XpTally(feedback),
      rod: this.rod,
    })
    this.othersFishing = new OthersFishing({
      scene: this,
      room,
      remote: this.remote,
      now: () => this.store.now(),
      ear: () => this.player.position,
      toScreen: (world) => space.toScreen(world),
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
    })
    this.remote.keepNamesOff(this.othersFishing)

    if (home) {
      const gate = doorCentre(home)
      const foot = tileToWorld(gate.x, gate.y, vec2())
      this.homePin = new HomePin(
        this,
        foot,
        this.farmerPin,
        () => ({ top: this.hud.bottom, bottom: this.bottomTop }),
        () => {
          this.audio.play(SOUND.tap)
          walker.lookAt(foot.x, foot.y)
        },
      )
    }
    if (!clinic)
      this.approach = new TidalPath({
        scene: this,
        marsh,
        store: this.store,
        room,
        map: this.map,
        audio: this.audio,
        player: this.player,
        walker,
        bubbles: this.bubbles,
        reporter: this.reporter,
        water: this.water,
        pins: [this.farmerPin, this.homePin],
        band: () => ({ top: this.hud.bottom, bottom: this.bottomTop }),
        feedback,
        space,
        close: () => {
          this.bag.close()
          this.hud.closeMenu()
          this.bubbles.close()
          this.fishing.cancel()
          this.queue?.chores.clear()
          this.chip.hide()
          this.toast.hide()
        },
        rescue: () => {
          this.leaving = true
          this.scene.start(SCENE_KEY.clinic)
        },
      })
    const finds = this.approach?.finds
    if (finds)
      this.queue = new SceneChores(this, {
        clearing: finds,
        things: finds,
        bubbles: this.bubbles,
        walker,
        player: this.player,
        store: this.store,
        audio: this.audio,
        feedback,
        others: this.remote,
        horses: this.horses,
      })
    const canPan = (over: readonly Phaser.GameObjects.GameObject[]) =>
      !this.blocked && !this.fishing.ownsTap && !this.bag.isOpen && !this.hud.isMenuOpen && !this.startsOnUi(over)
    this.pan = new CameraPan(
      this,
      canPan,
      () => {
        this.walker?.stopFollowing()
        this.bubbles.close()
      },
      this.walker!,
      canPan,
    )
    const onResize = (size: Phaser.Structs.Size) => this.cameras.main.setSize(size.width, size.height)
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, onResize))
    if (this.input.keyboard) {
      for (const name of ACTION_KEYS)
        this.input.keyboard
          .addKey(name)
          .on('down', () => (this.fishing.ownsTap ? this.fishing.tap() : this.openNearest()))
    }
    listenForFishingTaps({
      scene: this,
      fishing: () => this.fishing,
      blocked: () => this.blocked,
      startsOnUi: (over) => this.startsOnUi(over),
      groundOf: (worldX, worldY, over) => this.groundOf(worldX, worldY, over),
      // The stones and planks over the water are for walking, not for the line.
      isFooting: (tile, worldX, worldY) => !!this.approach?.at(tile, worldX, worldY),
      onGroundTap: (tile, worldX, worldY, over) => this.onGroundTap(tile, worldX, worldY, over),
    })

    new DebugOverlay(this, this.map)
    exposeWorldDebugApi(this.game, this, {
      bagPanel: this.bag,
      player: this.player,
      bubbles: this.bubbles,
      riverFishing: () => {
        const into = bobberSpot(this.map, this.player.position)
        const bank = into ? fishingStand(this.map, into, this.player.position) : undefined
        return {
          state: this.fishing.state,
          water: into ? { u: into.x, v: into.y } : null,
          bank: bank ? { u: bank.x, v: bank.y } : null,
          msToTarget: this.fishing.msToTarget(),
          catchText: this.fishing.catchText,
          rodHeld: this.rod.isHeld,
          others: this.othersFishing.shown,
        }
      },
      walkTo: (u, v) => this.walker?.walkTo(u, v) ?? false,
      queue: () => this.queue,
      otherPlayers: () => this.remote.names,
      lighting: () => this.lighting.state(),
      weather: () => this.weather.state(),
      bagCell: (index) => this.bag.cellCentre(index),
      bagTab: (index) => this.bag.tabCentre(index),
      trailDoors: () =>
        this.map.doors.map((door) => {
          const centre = doorCentre(door)
          return { name: door.name, u: centre.x, v: centre.y }
        }),
    })
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.room || !this.walker || this.connection?.blocksPlay) return
    try {
      this.step(deltaMs)
    } catch (error) {
      reportClientError(error)
    }
  }

  private step(deltaMs: number): void {
    this.approach?.advance()
    const paused = this.blocked || this.hud.isMenuOpen || (this.meals?.isEating ?? false)
    this.approach?.finds?.update(deltaMs, this.isRaining, paused)
    this.queue?.update(paused)
    if (!this.fishing.active) this.walker!.update(deltaMs, this.blocked || this.meals?.isEating)
    this.fishing.update(deltaMs, this.bag.isOpen || this.hud.isMenuOpen)
    this.farmerPin.update(this.time.now, this.blocked)
    this.homePin?.update(this.time.now, this.blocked)
    if (
      !this.approach?.drowning &&
      !this.approach?.leaping &&
      !this.clinic?.care?.isLyingDown &&
      !this.horses?.movesFarmer
    )
      this.reporter.report(this.player.position, this.player.facing, this.player.isMoving)
    this.occlusion.update(deltaMs, this.player.sprite.x, this.player.sprite.y)
    this.farmerGhost.update(this.occlusion.hidingFarmer)
    this.remote.update()
    this.horses?.update(deltaMs)
    this.clinic?.update(deltaMs)
    this.othersFishing.update()
    this.voice.update(performance.now(), deltaMs)
    this.queue?.pins.update()
    this.remote.updateNames()
    const feet = this.grassFeet
    feet.length = 1
    feet[0] = this.player.sprite
    this.remote.appendFeet(feet)
    this.grass.update(feet)
    if (!this.clinic) this.weather.update(deltaMs, this.store.now(), this.lighting.hour.minute, feet)
    this.lighting.update(this.store.now())
    if (!this.clinic) {
      const { weatherNow: weather, isRaining } = this
      const minute = this.lighting.hour.minute
      this.audio.playMusic(musicAt(this.place === 'brejo' ? BREJO_MUSIC : RIVER_MUSIC, minute))
      const rings = this.approach?.update(isNightMinute(minute), isRaining, weather === 'tempestade')
      this.water?.update(deltaMs, { ...this.lighting.hour, ...this.weather.overWater }, rings)
      this.ambient.update(this.lighting.hour, deltaMs)
      this.weatherSounds.update(deltaMs, this.store.now(), minute)
    }
    this.hud.updateClock(this.lighting.hour, this.sky)
    this.shadows.update(this.lighting.hour.minute, this.lighting.hour)
  }

  private get weatherNow() {
    return this.sky?.reading ? weatherKindOf(this.sky.reading) : 'limpo'
  }

  private get isRaining(): boolean {
    return this.weatherNow === 'chuva' || this.weatherNow === 'tempestade'
  }

  private startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return over.some(
      (o) =>
        this.bubbles.owns(o) ||
        this.chip.owns(o) ||
        this.hud.owns(o) ||
        this.bag.owns(o) ||
        this.gifts.owns(o) ||
        this.farmerPin.owns(o) ||
        this.homePin?.owns(o) === true ||
        this.approach?.owns(o) === true ||
        this.clinic?.owns(o) === true,
    )
  }

  /** The ground point (tiles) a tap is for, or undefined when the interface took it or it was a drag. */
  private groundOf(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): Vec2 | undefined {
    if (this.blocked || this.meals?.isEating || this.pan.consumedGesture || this.startsOnUi(over)) return undefined
    if (this.bag.isOpen) {
      this.bag.close()
      return undefined
    }
    if (this.hud.isMenuOpen) {
      this.hud.closeMenu()
      return undefined
    }
    if (this.bubbles.isOpen) {
      this.bubbles.close()
      return undefined
    }
    const numbered = this.queue?.taps.numberAt(worldX, worldY, over)
    if (numbered) {
      if (this.rod.isHeld) this.putRodAway()
      this.showBubbles(numbered)
      return undefined
    }
    const tile = worldToTile(worldX, worldY, vec2())
    if (this.place === 'rio' && (tile.x < 1 || tile.y < 1) && !doorAt(this.map, tile)) return undefined
    return tile
  }

  /** A tap on the ground with no rod in hand opens bubbles where it landed, "walk" first. */
  private onGroundTap(
    tile: Vec2,
    worldX: number,
    worldY: number,
    over: readonly Phaser.GameObjects.GameObject[],
  ): void {
    const target =
      this.clinic && doorAt(this.map, tile)
        ? this.clinic.exit()
        : (this.clinic?.care?.among(over) ??
          this.approach?.at(tile, worldX, worldY) ??
          this.interactions.at(tile, over))
    if (!target) return
    this.showBubbles({ ...target, farmer: this.interactions.ownFarmer?.(worldX, worldY) })
  }

  private openNearest(): void {
    if (this.blocked || this.meals?.isEating || this.rod.isHeld) return
    const near = this.approach?.nearest() ?? this.interactions.nearest(this.player.position)
    const target =
      this.clinic && near && doorAt(this.map, near.tile)
        ? this.clinic.exit()
        : (this.clinic?.care?.near(this.player.position) ?? near)
    if (!target) return
    this.showBubbles(target)
  }

  private showBubbles(tapped: Interactable): void {
    const target = this.queue?.taps.offered(tapped) ?? tapped
    const actions = target.actions.filter((action) => RIVER_ACTIONS.has(action))
    if (actions.length === 0) return
    if (actions.includes(ACTION.travel) && this.approach && !this.approach.canTravel(target.target)) return
    this.bubbles.show({ ...target, actions }, {}, this.approach?.extras(target) ?? this.clinic?.care?.extras(target))
    this.audio.play(SOUND.bubbles)
  }

  private onAction(choice: ChosenAction) {
    this.audio.play(SOUND.tap)
    if (this.reactions?.choose(choice)) return
    this.fishing.cancel()
    if (this.blocked || this.clinic?.care?.choose(choice) || this.horses?.choose(choice)) return
    if (this.queue?.choose(choice)) return
    this.queue?.chores.clear()
    if (choice.action === ACTION.walk) this.walker?.walkTo(choice.tile.x, choice.tile.y)
    else if (choice.action === ACTION.travel || choice.action === ACTION.enter)
      this.goThrough(doorOfTarget(this.map, choice.target))
    else if (choice.action === ACTION.fish) this.goFish(choice.tile)
  }

  /** Goes to the bank by the tapped water and casts, from a bubble or with the rod already in hand. */
  private goFish(tapped: Vec2): void {
    const walker = this.walker
    if (!walker) return
    this.queue?.chores.clear()
    walker.follow()
    goFishing(
      {
        map: this.map,
        player: this.player,
        fishing: this.fishing,
        denied: () => this.audio.play(SOUND.denied),
        walkTo: (u, v, onArrival) => walker.walkTo(u, v, onArrival),
        onFoot: (place, run) => (this.horses ? this.horses.onFoot(place, run) : run()),
      },
      vec2(tapped.x, tapped.y),
    )
  }

  /** The rod back into the Bolsa: its check, or a tap off the water. */
  private putRodAway(): void {
    this.walker?.cancelArrival()
    const rod = this.chip.putAway()
    if (rod) this.feedback.emit('toolStowed', { iconId: rod.iconId, screenX: rod.x, screenY: rod.y })
  }

  /** Where the interface at the bottom of the screen begins: what floats over the world keeps above it. */
  private get bottomTop(): number {
    return Math.min(this.voice.top, this.chip.top ?? Infinity)
  }

  /** What is asked next is judged where the farmer stands now. */
  private reportPosition() {
    this.reporter.tell(this.player.position, this.player.facing)
  }
  private goThrough(door: MapDoor | undefined) {
    const room = this.room
    if (!door || !room) return
    const centre = doorCentre(door)
    const goIn = () => {
      this.reportPosition()
      void requestTravel(room, door.name).then((mapId) => {
        if (room !== this.room || !this.scene.isActive()) return
        if (this.approach?.drowning) return
        if (!mapId) return this.audio.play(SOUND.denied)
        this.leaving = true
        fadeToMap(this, mapId)
      })
    }
    const walk = () => this.walker?.walkTo(centre.x, centre.y, goIn)
    if (this.horses) this.horses.passDoor(door, walk)
    else walk()
  }
}

export class BrejoScene extends RiverScene {
  constructor() {
    super('brejo')
  }
}
export class ClinicScene extends RiverScene {
  constructor() {
    super('clinica')
  }
}
