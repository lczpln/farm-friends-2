import {
  brazilMinuteOfDay,
  danceSpot,
  danceUnlocked,
  equippedRodId,
  findPath,
  fishingBoardOf,
  forgeBoardOf,
  isDonationAmount,
  isRepairId,
  isTioOnJob,
  isVillageOpen,
  MAP_ID,
  MAP_SPAWN,
  NPC_TALK_REACH_TILES,
  npcSpawn,
  orderBoardOf,
  placeClinic,
  smeltsWaiting,
  vec2,
  VILLAGE_MSG,
  VILLAGE_NPC,
  VILLAGE_NPCS,
  VILLAGE_PIECE,
  wildSheetOf,
  type DocMessage,
  type MapDoor,
  type MapId,
  type MapPiece,
  type Vec2,
  type VillageNpcId,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { PlaceSoundscape } from '../audio/PlaceSoundscape'
import { villageSoundIds } from '../audio/sceneSounds'
import { ANA_SHOP } from '../constants/anaShop'
import { VILLAGE_MAP_KEY } from '../constants/assets'
import { SOUND, VILLAGE_SOUNDS } from '../constants/audio'
import { CARPENTRY_FEEL } from '../constants/carpentry'
import { CHAMPIONSHIP_LOOK } from '../constants/championship'
import { FORGE_FEEL, FORGE_PIECE } from '../constants/forge'
import {
  ACTION,
  ACTION_LABELS,
  BUBBLE_ARC_RADIUS,
  FISHING_BOARD_TARGET,
  FORGE_BOARD_TARGET,
  ORDER_BOARD_TARGET,
  type ActionId,
} from '../constants/interaction'
import { DOOR_OPEN_MS } from '../constants/interiors'
import {
  NPC_ACTIONS,
  NPC_HOME_PIECE,
  NPC_TALK_OVER_BAG,
  NPC_TALK_STAND_TILES,
  NPC_TARGET_PREFIX,
} from '../constants/village'
import { VILLAGE_NAME } from '../constants/worldFeel'
import type { WorldDebugSource } from '../debug/worldDebugApi'
import type { SceneHorsesParts } from '../horses/SceneHorses'
import type { ActionExtras } from '../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { joinVillageRoom, type JoinedRoom } from '../net/joinRoom'
import { sendIfOpen } from '../net/sendIfOpen'
import { addIcon } from '../ui/icons'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { AnaChampionship } from '../village/AnaChampionship'
import { AnaShop } from '../village/AnaShop'
import { BandstandDance } from '../village/BandstandDance'
import { CidaForge } from '../village/CidaForge'
import { ClosedHomes } from '../village/ClosedHomes'
import { DonationBox } from '../village/DonationBox'
import { FairStall } from '../village/FairStall'
import { ForestPin } from '../village/ForestPin'
import { ForgeBeat } from '../village/ForgeBeat'
import { FountainStory } from '../village/FountainStory'
import { GuilhermeStable } from '../village/GuilhermeStable'
import { plaqueTexture } from '../village/HangingPlaque'
import { LurdinhaStall } from '../village/LurdinhaStall'
import { NpcTalk } from '../village/NpcTalk'
import { OrderBoard } from '../village/OrderBoard'
import { PatriciaShop } from '../village/PatriciaShop'
import { SmeltWaiting } from '../village/SmeltWaiting'
import { StallTrade } from '../village/StallTrade'
import { TioCarpentry } from '../village/TioCarpentry'
import { TrailPin } from '../village/TrailPin'
import { VillageNpcFigures, type NpcTagContext } from '../village/VillageNpcFigures'
import { VillageRestoration } from '../village/VillageRestoration'
import { VillageView } from '../village/VillageView'
import { AmbientLife } from '../world/AmbientLife'
import { bindClinicDoor } from '../world/brejo/ClinicDoor'
import { GrassBends } from '../world/GrassBends'
import { pieceNameOf } from '../world/pieceName'
import { FountainWater } from '../world/water/FountainWater'
import { layTiledMap, type LaidMap } from './base/layTiledMap'
import { MapScene, type MapUi, type Over, type PlaceName } from './base/MapScene'
import { OpenAir, type MapAir } from './base/OpenAir'
import type { Seat } from './base/takeSeat'

/** A thing of the village one walks up to and uses: where it stands and its image. */
interface Fixture {
  piece: MapPiece
  image: Phaser.GameObjects.Image
}

/**
 * Vila do Sino (M4): one village for everyone, in copies of up to 30 players. The villagers and their shops, the boards
 * by their doors, the chapel's donation box, the fountain's and the bandstand's tales, and Wilso's clinic.
 */
export class VillageScene extends MapScene {
  /** The shops and the villagers wait for answers that a dropped connection may have taken with it. */
  protected override readonly comesInAgain = true
  private view!: VillageView
  private npcs!: VillageNpcFigures
  private talk!: NpcTalk
  private closedHomes!: ClosedHomes
  private clinic!: ReturnType<typeof bindClinicDoor>
  private fair: FairStall | undefined
  private guilherme!: GuilhermeStable
  private patricia!: PatriciaShop
  private stall!: LurdinhaStall
  private fishingShop!: AnaShop
  private championship!: AnaChampionship
  private forge!: CidaForge
  /** Tio Cedinho's carpentry (#273). */
  private carpentry!: TioCarpentry
  private donation!: DonationBox
  /** The order board on the mural (#194). */
  private orderBoard!: OrderBoard
  private restoration: VillageRestoration | undefined
  private fountainStory: FountainStory | undefined
  private dance: BandstandDance | undefined
  private soundscape!: PlaceSoundscape
  /** The boards by Ana's and Dona Cida's doors take orders at any hour. */
  private fishingBoard: Fixture | undefined
  private forgeBoard: Fixture | undefined
  /** The lamp over Ana's board: a tap on it is one on the board. */
  private fishingLamp: Phaser.GameObjects.Image | undefined
  /** The buildings the NPCs go into at night, by their image: a tap there answers while they sleep. */
  private readonly homes = new Map<Phaser.GameObjects.GameObject, VillageNpcId>()
  private readonly tagContext: NpcTagContext = {
    player: vec2(),
    talking: undefined,
    bubblesOpen: false,
    hudBottomWorldY: 0,
  }
  private readonly isUp = (npc: VillageNpcId) => this.npcs.isUp(npc)

  constructor() {
    super(MAP_ID.village)
  }

  protected override reset(): void {
    this.homes.clear()
    this.restoration = undefined
    this.fountainStory = undefined
    this.dance = undefined
    this.fishingLamp = undefined
  }

  protected override placeName(): PlaceName {
    return { style: 'village', name: VILLAGE_NAME }
  }

  protected override join(): Promise<JoinedRoom> {
    return joinVillageRoom()
  }

  protected override lay(): LaidMap {
    const laid = layTiledMap(this, VILLAGE_MAP_KEY)
    placeClinic(laid.map)
    const roadTo = (mapId: MapId) => laid.map.doors.find((door) => door.targetMap === mapId)
    return { ...laid, threshold: roadTo(MAP_ID.trail), sideDoor: roadTo(MAP_ID.morro) }
  }

  protected override makeAir(): MapAir {
    return new OpenAir({
      scene: this,
      sky: this.sky!,
      audio: this.audio,
      lighting: this.lighting,
      pieces: this.pieceImages,
      groundLayer: this.groundLayer,
      float: () => undefined,
      fountain: FountainWater.in(this, this.pieceImages),
      ambient: new AmbientLife(this, this.pieceImages),
      grass: new GrassBends(this, this.pieceImages),
    })
  }

  protected override ownSounds(): readonly string[] {
    return villageSoundIds()
  }

  protected override playPlace(minute: number): void {
    this.soundscape.updateHour(minute)
  }

  protected override horseParts(): Partial<SceneHorsesParts> {
    return {
      stable: this.map.spawns.get(npcSpawn('guilherme', 'casa')),
      isByVillager: () => this.npcs.isBySomebody(this.player.position),
    }
  }

  // --- What stands in the village -----------------------------------------------------------------------------------------

  protected override furnish({ room }: Seat): void {
    this.soundscape = new PlaceSoundscape(this, this.audio, VILLAGE_SOUNDS)
    // The village's trees and rocks are scenery, just like those along the trail.
    for (const piece of this.map.pieces) if (wildSheetOf(piece.piece)) this.interactions.removePiece(piece.id)
    this.clinic = bindClinicDoor(this, this.map, this.interactions)
    this.putVillagersOut(room)
    this.hangBoards()
    this.openShops(room)
    this.openForge(room)
    this.openCarpentry(room)
    this.placeDonationBox(room)
    this.placeOrderBoard(room)
    this.tellTales(room)
    this.pointAtRoads()
  }

  private fixture(piece: MapPiece | undefined): Fixture | undefined {
    const image = piece && this.pieceImages[this.map.pieces.indexOf(piece)]
    return piece && image && { piece, image }
  }

  private pieceNamed(name: string): Fixture | undefined {
    return this.fixture(this.map.pieces.find(({ piece }) => piece === name))
  }

  private putVillagersOut(room: Room): void {
    const { audio, walker, remote } = this
    this.npcs = new VillageNpcFigures(
      this,
      room,
      this.map.spawns.get(npcSpawn('ana', 'posto')),
      (id) => audio.play(id),
      (id) => id === VILLAGE_NPC.cedinho && isTioOnJob(this.store.doc, this.store.now()) && !this.carpentry.keepsTio,
    )
    remote.keepNamesOff(this.npcs)
    this.view = new VillageView({ scene: this, walker, npcs: this.npcs, space: this.feel.space })
    this.closedHomes = new ClosedHomes(this, this.map)
    this.markHomes()
    this.talk = new NpcTalk(
      this,
      room,
      this.toast,
      (id, semitones, gain) => audio.play(id, semitones, gain),
      () => this.store.doc.look.body,
      () => this.voice.top - NPC_TALK_OVER_BAG,
      (doc) => this.fishingShop.firstCan(doc, this.view.headOf('ana')),
      (doc) => {
        Object.assign(this.store.doc, doc)
        this.endDanceIfOver()
        this.store.changed()
        return () => this.showDance()
      },
    )
  }

  /** The NPCs' buildings take taps, so a closed door at night answers. */
  private markHomes(): void {
    this.map.pieces.forEach((piece, index) => {
      const npc = NPC_HOME_PIECE[piece.piece]
      const image = this.pieceImages[index]
      if (!npc || !image) return
      image.setInteractive({ pixelPerfect: true })
      this.homes.set(image, npc)
      if (npc === 'ana') {
        const sign = ANA_SHOP.lessons
        this.add
          .image(Math.round(image.x + sign.x), Math.round(image.y + sign.y), plaqueTexture(this, 'lessons'))
          .setOrigin(0.5, 0)
          .setDepth(image.depth)
      }
    })
  }

  /** The boards for night orders by Dona Cida's door (#171) and by Ana's, whose lamp is lit; the village's own mural is another. */
  private hangBoards(): void {
    this.forgeBoard = this.boardWith(forgeBoardOf(this.map), FORGE_BOARD_TARGET)
    this.fishingBoard = this.boardWith(fishingBoardOf(this.map), FISHING_BOARD_TARGET)
    if (!this.fishingBoard) return
    const { image } = this.fishingBoard
    const { bracket, boardMark } = ANA_SHOP
    const { x, y } = image.getCenter()
    const arm = addIcon(this, Math.round(x + bracket.x), Math.round(y + bracket.y), bracket.icon).setDepth(image.depth)
    this.fishingLamp = addIcon(this, arm.x + boardMark.x, arm.y + boardMark.y, boardMark.icon)
      .setDepth(arm.depth)
      .setInteractive({ pixelPerfect: true })
    this.lighting.addLight(this.fishingLamp.x, this.fishingLamp.y, 'pufferLamp')
  }

  private boardWith(piece: MapPiece | undefined, target: string): Fixture | undefined {
    const board = this.fixture(piece)
    if (board) this.interactions.addPiece(board.piece, board.image, target)
    return board
  }

  /** What every shop of the village is given. */
  private shopParts(room: Room) {
    const { store, bag, hud, toast, audio } = this
    return { scene: this, room, store, bag, hud, toast, audio }
  }

  private openShops(room: Room): void {
    const { view } = this
    const shop = this.shopParts(room)
    const trade = new StallTrade(shop)
    this.stall = new LurdinhaStall(trade)
    this.patricia = new PatriciaShop(trade, this.talk)
    void this.patricia.load()
    this.guilherme = new GuilhermeStable({
      shop,
      talk: this.talk,
      flying: new FlyingIcons(this),
      head: () => view.headOf('guilherme'),
      offSaddle: (run) => (this.horses ? this.horses.offSaddle(run) : run()),
    })
    const fair = this.pieceNamed(VILLAGE_PIECE.fair)
    this.fair = fair && new FairStall(shop, fair.image, fair.piece)
    this.fishingShop = new AnaShop({
      ...shop,
      cheer: () => this.npcs.cheerAna(),
      frame: (order) => (order ? view.frameBoard(this.fishingBoard?.image) : view.frameNpc('ana', ANA_SHOP.fromTop)),
      unframe: view.unframe,
    })
    this.championship = new AnaChampionship({
      scene: this,
      room,
      toast: this.toast,
      play: (id) => this.audio.play(id),
      now: () => this.store.now(),
      corner: () => this.bag.buttonCorner,
    })
  }

  private openForge(room: Room): void {
    const { view } = this
    const forge = this.pieceImages.find((image) => pieceNameOf(image) === FORGE_PIECE)
    const beat = forge && new ForgeBeat(this, forge)
    this.forge = new CidaForge({
      ...this.shopParts(room),
      flying: new FlyingIcons(this),
      cidaHead: () => view.headOf('cida'),
      cidaSprite: () => this.npcs.figureOf('cida')?.sprite,
      beat: () => beat?.play(),
      frameCida: () => view.frameNpc('cida', FORGE_FEEL.cidaFromTop),
      unframe: view.unframe,
      boardOnScreen: () => view.middleOf(this.forgeBoard?.image),
      frameBoard: () => view.frameBoard(this.forgeBoard?.image),
      fireOnScreen: () => beat && this.feel.space.toScreen(beat.fireAt()),
      melt: () => beat?.melt(),
    })
    if (beat)
      new SmeltWaiting(
        this,
        () => beat.fireAt(),
        () => smeltsWaiting(this.store.doc)[0]?.itemId,
      )
  }

  private openCarpentry(room: Room): void {
    const { view, hud, store, bag, audio, talk } = this
    this.carpentry = new TioCarpentry({
      scene: this,
      room,
      hud,
      store,
      bag,
      audio,
      talk,
      flying: new FlyingIcons(this),
      coinsOnScreen: () => hud.coinCentre(),
      frameTio: () => view.frameNpc('cedinho', CARPENTRY_FEEL.tioFromTop),
      unframe: view.unframe,
      pathOut: () => this.pathOutOfVillage('cedinho'),
      sendTioAway: (path) =>
        this.npcs.sendAway('cedinho', path, CARPENTRY_FEEL.leaveTilesPerSecond, CARPENTRY_FEEL.fadeMs, () => undefined),
    })
  }

  /** An NPC's walk out of the village, towards the farm gate (tiles), from where they stand. */
  private pathOutOfVillage(npc: VillageNpcId): Vec2[] {
    const from = this.npcs.positionOf(npc)
    const gate = this.map.spawns.get(MAP_SPAWN.villageFromFarm)
    return from && gate ? findPath(this.map.collision, from, gate) : []
  }

  /** The chapel's donation box (#174): its paper, fed by the room; the box image rattles on a gift. */
  private placeDonationBox(room: Room): void {
    const { store, hud, toast, audio, remote } = this
    this.donation = new DonationBox({
      scene: this,
      room,
      store,
      hud,
      toast,
      audio,
      image: this.pieceNamed(VILLAGE_PIECE.donationBox)?.image,
      deeds: remote.deeds,
      villageDonated: () => (room.state as { donated?: number }).donated ?? 0,
    })
  }

  /** The order board (#194) on the village's own mural, fed by the room. */
  private placeOrderBoard(room: Room): void {
    this.boardWith(orderBoardOf(this.map), ORDER_BOARD_TARGET)
    const { store, hud, bag, audio } = this
    this.orderBoard = new OrderBoard({ scene: this, room, store, hud, bag, audio, levelUp: this.feel.levelUp })
  }

  /** The buildings the donations mend, the fountain's story and the bandstand's dance. */
  private tellTales(room: Room): void {
    const { store, walker, audio, toast, map, pieceImages: images, shadows, lighting, donation } = this
    const fountain = this.pieceNamed(VILLAGE_PIECE.fountain)
    this.fountainStory =
      fountain &&
      new FountainStory({ scene: this, room, store, walker, audio, ...fountain, band: () => this.calmBand() })
    this.showDance()
    this.restoration = new VillageRestoration({
      scene: this,
      room,
      map,
      images,
      shadows,
      lighting,
      walker,
      audio,
      toast,
      donation,
    })
  }

  private pointAtRoads(): void {
    const { doors } = this.map
    for (const [mapId, Pin] of [
      [MAP_ID.morro, ForestPin],
      [MAP_ID.trail, TrailPin],
    ] as const) {
      const road = doors.find((door) => door.targetMap === mapId)
      if (!road) continue
      const foot = this.footOf(road)
      this.pins.add(Pin, foot, () => this.walker.lookAtRoadEnd(foot))
    }
  }

  protected override arrived(): void {
    this.restoration?.ready()
    this.fountainStory?.arrive()
  }

  protected override docArrived(_message: DocMessage): void {
    this.endDanceIfOver()
  }

  protected override refreshed(): void {
    this.carpentry.refresh(this.store.now())
  }

  /** The invitation and Cedinho's reply lead here until the player has seen the bow. */
  private showDance(): void {
    if (this.dance || this.talk.isOpen || !danceUnlocked(this.store.doc)) return
    const spot = danceSpot(this.map)
    if (spot)
      this.dance = new BandstandDance(this, spot, this.audio, () => {
        this.dance = undefined
        if (this.room && danceUnlocked(this.store.doc)) sendIfOpen(this.room, VILLAGE_MSG.sawBow)
      })
  }

  private endDanceIfOver(): void {
    if (!this.dance || danceUnlocked(this.store.doc)) return
    this.dance.destroy()
    this.dance = undefined
  }

  // --- A frame ----------------------------------------------------------------------------------------------------------------

  protected override get isShowing(): boolean {
    return !!this.restoration?.showing || !!this.fountainStory?.showing
  }

  protected override get hidesPins(): boolean {
    return this.held || this.talk.isOpen
  }

  protected override ownUi(): readonly MapUi[] {
    const { talk } = this
    const talking: MapUi = { owns: (object) => talk.owns(object), isOpen: talk.isOpen }
    return [talking, this.donation, this.championship.sheet, this.orderBoard]
  }

  protected override frame(deltaMs: number): void {
    const { player, npcs, tagContext, bubbles } = this
    const { worldView, zoom } = this.cameras.main
    const { minute } = this.lighting.hour
    tagContext.player = player.position
    tagContext.talking = this.talk.speaking
    tagContext.bubblesOpen = bubbles.isOpen
    tagContext.hudBottomWorldY = worldView.y + this.hud.bottom / zoom
    npcs.update(deltaMs, tagContext)
    this.closedHomes.update(this.isUp)
    this.clinic.update(this.isClinicOpen)
    if (!this.isClinicOpen && !this.leaving && this.clinic.selected) bubbles.close()
    this.fair?.update()
    this.donation.update()
    const isWatching = !this.held && !this.meals.isEating && !player.isMoving && !this.isSheetOpen && !bubbles.isOpen
    this.dance?.update(player.position, isWatching, deltaMs)
    this.fountainStory?.update(deltaMs, minute, this.sky?.reading?.rainMm ?? 0, player.position)
  }

  protected override ownFeet(feet: Vec2[]): void {
    this.npcs.appendFeet(feet)
  }

  // --- Taps -------------------------------------------------------------------------------------------------------------------

  /** The last row and column are empty space beyond the bank. */
  protected override isOffMap(tile: Vec2): boolean {
    return tile.y >= this.map.heightTiles - 1 || tile.x >= this.map.widthTiles - 1
  }

  protected override tapThing(tile: Vec2, world: Vec2, over: Over): boolean {
    const npc = this.npcs.npcAmong(over)
    if (npc) this.showBubbles(this.npcTarget(npc, tile))
    return !!npc || !!this.fountainStory?.tap(world.x, world.y, (piece, arrive) => this.goToPiece(piece, arrive))
  }

  protected override targetAt(tile: Vec2, world: Vec2, over: Over): Interactable | undefined {
    this.answerIfAsleep(over)
    if (this.fair && over.includes(this.fair.icon)) return this.interactions.onPiece(this.fair.piece.id)
    const isLamp = this.fishingLamp && this.fishingBoard && over.includes(this.fishingLamp)
    return super.targetAt(tile, world, isLamp ? [this.fishingBoard!.image] : over)
  }

  protected override offer(target: Interactable): Interactable | undefined {
    if (!this.clinic.matches(target) || this.isClinicOpen) return this.clinic.present(target)
    this.talk.asleep()
    return undefined
  }

  protected override extrasOf(): ActionExtras {
    const named = (action: ActionId) => ({ text: ACTION_LABELS[action] })
    return {
      [ACTION.forecast]: { caption: { ...named(ACTION.forecast), above: true } },
      [ACTION.tip]: { caption: { ...named(ACTION.tip), ...(this.championship.isOn && CHAMPIONSHIP_LOOK.tipCaption) } },
      [ACTION.fishingShop]: { caption: named(ACTION.fishingShop) },
      [ACTION.fishingOrder]: { caption: named(ACTION.fishingOrder) },
    }
  }

  /** An NPC's bubbles: walk there, talk and any actions specific to that villager. */
  private npcTarget(npc: VillageNpcId, tile: Vec2): Interactable {
    const { sprite } = this.npcs.figureOf(npc)!
    const top = sprite.getTopCenter()
    const actions = [ACTION.walk, ...(NPC_ACTIONS[npc] ?? [ACTION.talk])].filter(
      (action) => action !== ACTION.championship || this.championship.isOn,
    )
    return {
      target: `${NPC_TARGET_PREFIX}${npc}`,
      anchor: vec2(top.x, top.y + BUBBLE_ARC_RADIUS),
      tile: vec2(tile.x, tile.y),
      actions,
      outline: { images: [sprite] },
    }
  }

  /** A tap on the home of an NPC who is in for the night: "z z z" from the tapped spot, and when they open. */
  private answerIfAsleep(over: Over): void {
    const npc = over.map((object) => this.homes.get(object)).find((id) => id !== undefined)
    if (!npc || this.npcs.isUp(npc)) return
    this.closedHomes.snore(npc)
    this.talk.asleep()
  }

  // --- What the bubbles do ----------------------------------------------------------------------------------------------------

  protected override act(choice: ChosenAction): boolean {
    const { action, target } = choice
    const npc = target.startsWith(NPC_TARGET_PREFIX) ? target.slice(NPC_TARGET_PREFIX.length) : ''
    if (npc in VILLAGE_NPCS) this.goToNpc(npc as VillageNpcId, action)
    else if (action === ACTION.enter) this.goThrough(this.clinic.door)
    else if (action === ACTION.donate)
      this.goToPiece(this.pieceNamed(VILLAGE_PIECE.donationBox)?.piece, () => this.donation.open())
    else if (action === ACTION.orders) this.goToPiece(orderBoardOf(this.map), () => this.orderBoard.open())
    else if (action === ACTION.fair) this.goToPiece(this.fair?.piece, () => this.fair?.open())
    else if (action === ACTION.fishingOrder) this.goToPiece(this.fishingBoard?.piece, () => this.fishingShop.open(true))
    else if (action === ACTION.forgeOrder) this.goToPiece(this.forgeBoard?.piece, () => this.forge.open('order'))
    else return false
    return true
  }

  /** Walks up beside an NPC (the nearest place to talk to them from), then runs the chosen action. */
  private goToNpc(npc: VillageNpcId, action: ActionId): void {
    const at = this.npcs.positionOf(npc)
    if (!at) return
    const arrive = () => {
      if (action === ACTION.walk) return
      this.tellPosition()
      this.startWith(npc, action)
    }
    if (action === ACTION.stable) void this.guilherme.load()
    const place = { position: at, reach: NPC_TALK_REACH_TILES, gap: NPC_TALK_STAND_TILES }
    if (!this.walker.walkBeside(place, arrive)) arrive()
  }

  private startWith(npc: VillageNpcId, action: ActionId): void {
    if (action === ACTION.talk) this.talk.ask({ npc })
    else if (action === ACTION.forecast) this.talk.ask({ npc, forecast: true })
    else if (action === ACTION.tip) this.talk.ask({ npc, tip: true })
    else if (action === ACTION.fishingShop) this.fishingShop.open()
    else if (action === ACTION.championship) this.championship.ask()
    else if (action === ACTION.animalShop) this.patricia.open()
    else if (action === ACTION.stallSell) this.stall.openSell()
    else if (action === ACTION.stallSeeds) this.stall.openSeeds()
    else if (action === ACTION.forge) this.forge.open()
    else if (action === ACTION.repairs) this.carpentry.open()
    else if (action === ACTION.stable) this.guilherme.open()
  }

  /** Walks up beside a village piece (the donation box, the mural), then opens it. */
  private goToPiece(piece: MapPiece | undefined, open: () => void): void {
    if (!piece) return
    const arrive = () => {
      this.tellPosition()
      open()
    }
    if (!this.walker.walkBeside(piece, arrive)) arrive()
  }

  // --- The clinic -------------------------------------------------------------------------------------------------------------

  private get isClinicOpen(): boolean {
    return isVillageOpen(brazilMinuteOfDay(this.store.now()))
  }

  protected override turnsAway(door: MapDoor): boolean {
    if (door !== this.clinic.door || this.isClinicOpen) return false
    this.talk.asleep()
    return true
  }

  /** Its door is seen to open before he goes in. */
  protected override leaveFor(mapId: MapId): void {
    if (mapId !== MAP_ID.clinic) return super.leaveFor(mapId)
    this.leaving = true
    this.input.enabled = false
    this.clinic.open()
    this.audio.play(SOUND.doorOpen)
    this.time.delayedCall(DOOR_OPEN_MS, () => super.leaveFor(mapId))
  }

  protected override debugParts(): Partial<WorldDebugSource> {
    const { talk, donation, orderBoard, carpentry, store } = this
    return {
      npcs: () => this.npcs.drawn(),
      donationButton: (amount) => (isDonationAmount(amount) ? donation.buttonCentre(amount) : undefined),
      goldenBookButton: () => donation.bookButtonCentre(),
      orderDeliverButton: (index) => orderBoard.deliverCentre(index),
      forgeButton: () => this.forge.buttonCentre(),
      decoration: (target) => carpentry.decorationPoint(target),
      fishingGear: () => ({ rod: equippedRodId(store.doc), bait: store.doc.fishing.bait }),
      repairButton: (repair) => (isRepairId(repair) ? carpentry.plankCentre(repair) : undefined),
      reis: () => store.doc.wallet.reis,
      npcLine: () => {
        const { speaking: npc, saying: line } = talk
        return npc && line ? { npc, line } : undefined
      },
    }
  }
}
