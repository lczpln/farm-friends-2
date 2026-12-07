import {
  collectShipping,
  seePlayer,
  addItem,
  applyTilesToGround,
  cropOfSeed,
  CROPS,
  DEFAULT_SPAWN,
  energyAt,
  findPath,
  GroundTileset,
  loadTiledMap,
  readGround,
  refillCan,
  tileKey,
  tileToWorld,
  vec2,
  worldToTile,
  type FarmRefusal,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type TiledMap,
} from '@ff2/shared'
import Phaser from 'phaser'
import { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { FARM_MAP_KEY, GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY, WALK_TARGET_KEY } from '../constants/assets'
import { CAMERA_FOLLOW_LERP } from '../constants/camera'
import { DEFAULT_LOOK } from '../constants/character'
import { DEPTH } from '../constants/depth'
import { DEFAULT_FARM, FARM_REFRESH_MS } from '../constants/farm'
import { ACTION_KEYS, TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import {
  ACTION,
  ACTION_LABELS,
  DOUBLE_TAP_MS,
  MAX_SEED_BUBBLES,
  PAINT_ACTIONS,
  ZONE_KIND,
  type ActionId,
} from '../constants/interaction'
import { SAVE_INTERVAL_MS } from '../constants/save'
import { SCENE_KEY } from '../constants/scenes'
import { LOW_ENERGY, PAPER_PANEL_KEY } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { exposeDebugApi } from '../debug/debugApi'
import { Player } from '../entities/Player'
import { CropLayer } from '../farm/CropLayer'
import { FarmPlots, type PlotOutcome } from '../farm/FarmPlots'
import { FarmSoundscape } from '../farm/FarmSoundscape'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import { DoubleTap } from '../interaction/DoubleTap'
import type { BubbleOption, ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { SoilPainter, type Cell } from '../interaction/SoilPainter'
import { GameClock } from '../state/GameClock'
import { loadLocalPlayer } from '../state/localPlayerSave'
import { PlayerStore } from '../state/PlayerStore'
import { startPlayer } from '../state/startPlayer'
import { BagPanel } from '../ui/BagPanel'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { Toast } from '../ui/kit/Toast'
import { GameFeedback } from '../state/GameFeedback'
import { FarmFeel } from '../farm/FarmFeel'
import { createFarmBagViews, type FarmBagViews } from '../farm/bagViews'
import { EnergyCostTag } from '../ui/EnergyCostTag'
import { FarmHud } from '../ui/FarmHud'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { createWorkMarkTextures } from '../work/workMarkTextures'
import { ToolStrip } from '../ui/ToolStrip'
import { WorkQueue, type WorkJob } from '../work/WorkQueue'
import { WorkEffects } from '../farm/WorkEffects'
import { WORK_LOOK } from '../constants/effects'
import { GroundLayer } from '../world/GroundLayer'
import { createPieceLayer } from '../world/PieceLayer'
import { worldBoundsOf } from '../world/worldBounds'
import type { FarmSceneData } from './entry/entryScreen'

/** Refusals worth a "no" sound (the others only mean "nothing to do on this cell"). */
const REFUSALS_TO_SOUND: ReadonlySet<FarmRefusal> = new Set(['no-energy', 'no-seed', 'can-empty'])
/** Sound of each piece of plot work. */
const WORK_SOUND: Partial<Record<ActionId, string>> = {
  [ACTION.till]: SOUND.till,
  [ACTION.plant]: SOUND.plant,
  [ACTION.water]: SOUND.water,
  [ACTION.harvest]: SOUND.harvest,
}
/** The farmer uses the well or the box when they stop this close to it (tiles). */
const PIECE_REACH_TILES = 2.5
const WELL_PIECE = 'poco'
const SHIPPING_BOX_PIECE = 'caixote'

/**
 * The player's farm: ground, pieces, crops, the walking farmer and their work, the HUD and the bag. Plays on the
 * player doc (PlayerStore), saved in this browser while the game is offline (M2).
 */
export class FarmScene extends Phaser.Scene {
  private map!: GameMap
  private ground!: Ground
  private groundLayer!: GroundLayer
  private player!: Player
  private store!: PlayerStore
  private plots!: FarmPlots
  private crops!: CropLayer
  private workEffects!: WorkEffects
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private keyboard: KeyboardDirection | undefined
  private walkTarget!: Phaser.GameObjects.Image
  private pan!: CameraPan
  private painter!: SoilPainter
  private strip!: ToolStrip
  private work!: WorkQueue
  private hud!: FarmHud
  private bag!: BagPanel
  private toast!: Toast
  private readonly feedback = new GameFeedback()
  private bagViews!: FarmBagViews
  private costTag!: EnergyCostTag
  private audio!: GameAudio
  private soundscape!: FarmSoundscape
  private readonly doubleTap = new DoubleTap(DOUBLE_TAP_MS)
  private lastTapped: Interactable | undefined
  /** Run when the farmer stops walking (e.g. refill the can at the well). */
  private onArrival: (() => void) | undefined
  private followingPlayer = false
  private lowEnergyWarned = false
  private readonly keyDirection = vec2()
  private readonly scratch = vec2()
  /** The last action chosen in the bubbles (scripted checks). */
  lastAction: ChosenAction | undefined
  private entry: FarmSceneData = {}

  constructor() {
    super(SCENE_KEY.farm)
  }

  init(data: FarmSceneData): void {
    this.entry = data
  }

  create(): void {
    const tiled = this.cache.tilemap.get(FARM_MAP_KEY).data as TiledMap
    this.map = loadTiledMap(tiled)
    const bounds = worldBoundsOf(this.map)
    const spawn = this.map.spawns.get(DEFAULT_SPAWN)!

    const groundTileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    this.ground = readGround(tiled, groundTileset, problems)
    if (problems.length > 0) throw new Error(`farm ground:\n- ${problems.join('\n- ')}`)
    this.store = this.openStore(spawn)
    applyTilesToGround(this.ground, this.store.doc, this.store.now())
    this.groundLayer = new GroundLayer(this, FARM_MAP_KEY, this.ground, GROUND_TILESET_TEXTURE_KEY)
    const pieceImages = createPieceLayer(this, this.map, bounds)
    this.crops = new CropLayer(this)
    this.plots = new FarmPlots(this.store, this.ground, this.groundLayer, this.crops)
    this.workEffects = new WorkEffects(this)
    this.interactions = new Interactions(this.map, pieceImages)
    this.bubbles = new ActionBubbles(
      this,
      (choice) => this.onAction(choice),
      (choice) => this.onBubblePress(choice),
    )

    this.player = new Player(this, spawn, this.map.collision, this.store.doc.look)
    this.walkTarget = this.add.image(0, 0, WALK_TARGET_KEY).setDepth(DEPTH.groundMarkers).setVisible(false)

    createPaperPanelTexture(this, PAPER_PANEL_KEY)
    createWorkMarkTextures(this)
    this.work = new WorkQueue(this, this.player, this.map.collision, (job) => this.performWork(job))
    this.painter = new SoilPainter((cell, action, seedId) => this.markCell(cell, action, seedId))
    this.strip = new ToolStrip(this, () => this.putToolDown())
    this.hud = new FarmHud(this, this.store)
    this.costTag = new EnergyCostTag(this)
    this.audio = new GameAudio(this)
    this.bagViews = createFarmBagViews(this.store, (id) => this.audio.play(id))
    this.bag = new BagPanel(this, this.bagViews.bag, (open) => this.audio.play(open ? SOUND.open : SOUND.close))
    this.toast = new Toast(this)
    new FarmFeel(this.feedback, {
      flying: new FlyingIcons(this),
      toast: this.toast,
      hud: this.hud,
      bag: this.bag,
      audio: this.audio,
      payoutFrom: () => this.payoutFrom(),
    })
    this.soundscape = new FarmSoundscape(this.audio, this.ground, this.store.doc.farm.biome)
    this.audio.load(FarmSoundscape.soundIds(this.store.doc.farm.biome))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())

    this.setUpInput()
    this.setUpTimers()
    this.refresh()

    new DebugOverlay(this, this.map)
    exposeDebugApi(this.game, this, this.player, this.bubbles)
  }

  /** The saved farm of this browser, or a new one from the entry screens' character and farm. */
  private openStore(spawn: { x: number; y: number }): PlayerStore {
    const clock = new GameClock()
    const storage = window.localStorage
    const saved = loadLocalPlayer(storage)
    const doc =
      saved ??
      startPlayer({
        look: this.entry.look ?? DEFAULT_LOOK,
        farm: this.entry.farm ?? DEFAULT_FARM,
        spawn,
        now: clock.now(),
      })
    const store = new PlayerStore(doc, clock, storage)
    if (!saved) store.changed()
    return store
  }

  private setUpInput(): void {
    // No camera bounds: the player can walk to the map's edge and see the black world beyond it.
    this.followPlayer()
    // A one-finger drag from a bubble, or with a tool in hand, paints tiles instead of panning (way 3).
    this.pan = new CameraPan(
      this,
      (over) => !this.startsOnUi(over) && !this.painter.paintsOnDrag,
      () => {
        this.stopFollowing()
        this.bubbles.close()
      },
    )
    this.scale.on(Phaser.Scale.Events.RESIZE, (size: Phaser.Structs.Size) => {
      this.cameras.main.setSize(size.width, size.height)
    })
    if (this.input.keyboard) {
      this.keyboard = new KeyboardDirection(this.input.keyboard)
      for (const name of ACTION_KEYS) this.input.keyboard.addKey(name).on('down', () => this.openNearest())
    }
    listenForTaps(this, (worldX, worldY, over) => this.onTap(worldX, worldY, over))
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => this.onPointerMove(pointer))
    this.input.on(Phaser.Input.Events.POINTER_UP, () => {
      this.painter.release()
      if (!this.painter.isHolding) this.costTag.hide()
    })
  }

  private setUpTimers(): void {
    this.time.addEvent({ delay: FARM_REFRESH_MS, loop: true, callback: () => this.refresh() })
    this.time.addEvent({ delay: SAVE_INTERVAL_MS, loop: true, callback: () => this.store.flush() })
    const flush = () => this.store.flush()
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      flush()
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
    })
    this.store.onChange(() => {
      this.hud.updateEnergy(this.store.now())
      this.bag.refresh()
    })
  }

  /** Once a second: water runs out, crops move on, energy refills, the box is paid at midnight, music follows the hour. */
  private refresh(): void {
    const now = this.store.now()
    const restedBefore = this.store.doc.progress.restedXp
    seePlayer(this.store.doc.progress, now)
    if (this.store.doc.progress.restedXp !== restedBefore) this.store.changed()
    else this.store.touch()
    this.plots.refresh()
    const paid = collectShipping(this.store.doc, now)
    if (paid > 0) {
      this.store.changed()
      this.feedback.emit('paid', { reis: paid })
    }
    this.hud.updateEnergy(now)
    this.soundscape.updateClock(now)
  }

  // --- For scripted checks ------------------------------------------------------------------------------------------

  get playerStore(): PlayerStore {
    return this.store
  }

  get notice(): Toast {
    return this.toast
  }

  get bagPanel(): BagPanel {
    return this.bag
  }

  get energyTag(): EnergyCostTag {
    return this.costTag
  }

  /** Brings crops and the ground up to the (debug-moved) clock at once. */
  refreshNow(): void {
    this.refresh()
  }

  /**
   * Perf and screenshots: tills, plants and waters every free cell of the field with every crop at all stages (the
   * worst case to draw), bypassing energy and seeds.
   */
  fillField(): number {
    const doc = this.store.doc
    doc.progress.level = CROPS[CROPS.length - 1]!.unlockLevel
    let planted = 0
    for (let v = 0; v < this.ground.height; v++) {
      for (let u = 0; u < this.ground.width; u++) {
        if (!this.interactions.cellInZone(u, v, ZONE_KIND.plot)) continue
        const crop = CROPS[planted % CROPS.length]!
        addItem(doc.inventory, crop.seedId, 1)
        doc.energy.current = doc.energy.max
        doc.tools.canCharges = 1
        for (const action of [ACTION.till, ACTION.plant, ACTION.water]) {
          this.plots.perform({ u, v, action, seedId: crop.seedId })
        }
        const tile = doc.tiles[tileKey(u, v)]
        if (tile?.crop) {
          tile.crop.grownMs = (crop.growMs * (planted % 5)) / 4
          planted++
        }
      }
    }
    this.store.changed()
    this.refresh()
    return planted
  }

  isRipe(u: number, v: number): boolean {
    return this.plots.isRipe(u, v)
  }

  /** The ground at a cell. */
  soilAt(u: number, v: number): { terrain: string | undefined; wet: boolean } {
    return { terrain: this.ground.terrainOf(u, v), wet: this.ground.isWet(u, v) }
  }

  /** The work effects on show (debug checks). */
  get workEffectsShown(): string[] {
    return this.workEffects.shown()
  }

  get pendingWork(): number {
    return this.work.pending.length
  }

  get toolInHand(): ActionId | undefined {
    return this.painter.isHolding ? this.painter.action : undefined
  }

  doneButtonCentre(): { x: number; y: number } | undefined {
    return this.strip.doneButtonCentre()
  }

  /** Walks the player to a ground point (tiles) along a path around obstacles. A walk order drops pending work. */
  walkTo(u: number, v: number, onArrival?: () => void): boolean {
    this.work.clear()
    this.onArrival = onArrival
    const path = findPath(this.map.collision, this.player.position, vec2(u, v))
    if (path.length === 0) {
      this.onArrival = undefined
      return false
    }
    this.player.walkPath(path)
    this.followPlayer()
    const destination = path[path.length - 1]!
    tileToWorld(destination.x, destination.y, this.scratch)
    this.walkTarget.setPosition(this.scratch.x, this.scratch.y).setVisible(true)
    return true
  }

  override update(_time: number, deltaMs: number): void {
    if (this.keyboard) this.keyboard.read(this.keyDirection)
    if (this.keyDirection.x !== 0 || this.keyDirection.y !== 0) {
      this.followPlayer()
      this.work.clear()
      this.onArrival = undefined
    }
    this.work.update(deltaMs)
    this.player.update(deltaMs, this.keyDirection.x, this.keyDirection.y)
    this.soundscape.updateSteps(deltaMs, this.player.isMoving, this.player.position.x, this.player.position.y)
    if (!this.player.isWalkingPath) {
      if (this.walkTarget.visible) this.walkTarget.setVisible(false)
      if (this.onArrival) {
        const arrived = this.onArrival
        this.onArrival = undefined
        arrived()
      }
    }
  }

  // --- Taps and bubbles ---------------------------------------------------------------------------------------------

  private startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return over.some((o) => this.bubbles.owns(o) || this.strip.owns(o) || this.bag.owns(o))
  }

  /**
   * A tap never walks by itself: it opens bubbles where it landed, "walk" first (Lucas, 2026-12-05). A tap on a
   * bubble or the HUD is theirs; a drag that panned is not a tap. Two taps on a ripe plot harvest it.
   */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.pan.consumedGesture || this.startsOnUi(over)) return
    if (this.bag.isOpen) {
      this.bag.close()
      return
    }
    const tile = worldToTile(worldX, worldY, this.scratch)
    const cell = cellOf(tile.x, tile.y)
    if (this.painter.tap(cell)) return
    if (this.doubleTap.tap(cell, this.time.now) && this.plots.isRipe(cell.u, cell.v)) {
      this.bubbles.close()
      this.markCell(cell, ACTION.harvest)
      return
    }
    const target = this.interactions.at(tile, over)
    const shown =
      target.target === `zone:${ZONE_KIND.plot}`
        ? { ...target, actions: this.plots.actionsAt(cell.u, cell.v, target.actions) }
        : target
    this.lastTapped = shown
    this.bubbles.show(shown)
    this.audio.play(SOUND.bubbles)
  }

  private openNearest(): void {
    const target = this.interactions.nearest(this.player.position)
    if (!target) return
    this.lastTapped = target
    this.bubbles.show(target)
    this.audio.play(SOUND.bubbles)
  }

  /** Painting actions, and planting once a seed is picked. "Plantar" itself opens the seed arc. */
  private isPaint(choice: ChosenAction): boolean {
    return PAINT_ACTIONS.has(choice.action) && (choice.action !== ACTION.plant || choice.seedId !== undefined)
  }

  private onAction(choice: ChosenAction): void {
    this.lastAction = choice
    this.audio.play(SOUND.tap)
    if (this.isPaint(choice)) {
      // A tap on a paint bubble: its cell is marked and the tool stays in hand until "Pronto".
      this.painter.release()
      if (this.painter.isHolding) this.strip.show(this.toolLabel(choice))
      return
    }
    this.putToolDown()
    if (choice.action === ACTION.plant) this.openSeedArc()
    else if (choice.action === ACTION.walk) this.walkTo(choice.tile.x, choice.tile.y)
    else if (choice.action === ACTION.drawWater) this.walkTo(choice.tile.x, choice.tile.y, () => this.drawWater())
    else if (choice.action === ACTION.ship) this.walkTo(choice.tile.x, choice.tile.y, () => this.openShippingBox())
  }

  private toolLabel(choice: ChosenAction): string {
    const seed = choice.seedId ? cropOfSeed(choice.seedId) : undefined
    return seed ? seed.name : ACTION_LABELS[choice.action]
  }

  /** The planting arc: the newest seeds the bag holds, with their counts. */
  private openSeedArc(): void {
    const target = this.lastTapped
    if (!target) return
    const seeds: BubbleOption[] = []
    for (let i = CROPS.length - 1; i >= 0 && seeds.length < MAX_SEED_BUBBLES; i--) {
      const crop = CROPS[i]!
      const count = this.store.doc.inventory.find((s) => s.itemId === crop.seedId && s.quality === 0)?.qty ?? 0
      if (count > 0) seeds.push({ action: ACTION.plant, iconId: crop.seedId, seedId: crop.seedId, count })
    }
    if (seeds.length === 0) {
      this.audio.play(SOUND.denied)
      return
    }
    this.bubbles.showSeeds(target, seeds)
    this.audio.play(SOUND.bubbles)
  }

  private onBubblePress(choice: ChosenAction): void {
    if (!this.isPaint(choice)) return
    this.putToolDown()
    // The camera holds still while painting: the farmer starts working at once, and a camera that followed them
    // would slide the ground under the finger.
    this.stopFollowing()
    this.painter.press(choice.action, cellOf(choice.tile.x, choice.tile.y), choice.seedId)
  }

  /** One finger down and travelling while painting: mark the cell under it. Two fingers pan instead. */
  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown || !this.painter.paintsOnDrag || this.pan.consumedGesture) return
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) <= TAP_MAX_TRAVEL_ART_PX) return
    this.bubbles.close()
    const world = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2
    const tile = worldToTile(world.x, world.y, this.scratch)
    this.painter.dragOver(cellOf(tile.x, tile.y))
    this.costTag.show(this.markedEnergy(), pointer.x, pointer.y)
  }

  // --- Work -----------------------------------------------------------------------------------------------------

  private markedEnergy(): number {
    return this.work.pending.reduce((sum, job) => sum + this.plots.energyOf(job.action), 0)
  }

  /** Marks a cell for the farmer, where the action can be done there (in the field, by the farm rules). */
  private markCell(cell: Cell, action: ActionId, seedId?: string): boolean {
    if (!this.interactions.cellInZone(cell.u, cell.v, ZONE_KIND.plot)) return false
    if (this.map.collision.isBlockedAt(cell.u + CELL_CENTRE, cell.v + CELL_CENTRE)) return false
    const job: WorkJob = { u: cell.u, v: cell.v, action, seedId }
    const refusal = this.plots.check(job, this.work.pending)
    if (refusal) {
      if (REFUSALS_TO_SOUND.has(refusal)) this.audio.play(SOUND.denied)
      return false
    }
    return this.work.add(job)
  }

  /** The farmer reached a marked cell: apply the farm rule, then sound and HUD. */
  private performWork(job: WorkJob): void {
    // A ripe crop about to be pulled jumps from where it stood (its cell's image goes with the rule).
    if (job.action === ACTION.harvest && !this.plots.check(job, [])) this.crops.popAt(job.u, job.v)
    const outcome = this.plots.perform(job)
    const look = WORK_LOOK[job.action]
    if (look && !outcome.refusal) {
      if (look.arc) {
        const from = this.player.pointOf(look.arc.from)
        this.workEffects.throwOnto(look.arc, look.effect, from, this.player.sprite.depth, job.u, job.v)
      } else this.workEffects.playAt(look.effect, job.u, job.v)
    }
    this.afterWork(outcome, job)
    if (this.work.pending.length <= 1 && !this.painter.paintsOnDrag) this.costTag.hide()
  }

  private afterWork(outcome: PlotOutcome, job: WorkJob): void {
    if (outcome.refusal) {
      if (REFUSALS_TO_SOUND.has(outcome.refusal)) this.audio.play(SOUND.denied)
      return
    }
    const sound = WORK_SOUND[outcome.action]
    if (sound) this.audio.play(sound)
    if (outcome.harvest) {
      const at = this.toScreen(tileToWorld(job.u + CELL_CENTRE, job.v + CELL_CENTRE, this.scratch))
      this.feedback.emit('harvested', {
        itemId: outcome.harvest.itemId,
        qty: outcome.harvest.qty,
        screenX: at.x,
        screenY: at.y,
      })
      if (outcome.harvest.levelsGained > 0) this.audio.play(SOUND.levelUp)
    }
    const energy = energyAt(this.store.doc.energy, this.store.now())
    if (energy < LOW_ENERGY && !this.lowEnergyWarned) this.audio.play(SOUND.lowEnergy)
    this.lowEnergyWarned = energy < LOW_ENERGY
  }

  private drawWater(): void {
    if (!this.isNearPiece(WELL_PIECE)) return
    refillCan(this.store.doc)
    this.store.changed()
    this.audio.play(SOUND.drawWater)
  }

  /** At the box: the panel opens on what can go in it. */
  private openShippingBox(): void {
    if (!this.isNearPiece(SHIPPING_BOX_PIECE)) return
    this.bag.open(this.bagViews.shipping)
  }

  private isNearPiece(pieceId: string): boolean {
    const piece = this.map.pieces.find((p) => p.piece === pieceId)
    if (!piece) return false
    const { x, y } = this.player.position
    return Math.hypot(piece.position.x - x, piece.position.y - y) <= PIECE_REACH_TILES
  }

  /** A world point on the screen (screen-fixed UI coordinates). */
  private toScreen(world: { x: number; y: number }): { x: number; y: number } {
    const view = this.cameras.main.worldView
    const zoom = this.cameras.main.zoom
    return { x: (world.x - view.x) * zoom, y: (world.y - view.y) * zoom }
  }

  /** Payout coins rise from the shipping box when it is on screen, else from the top middle of the screen. */
  private payoutFrom(): { x: number; y: number } {
    const box = this.map.pieces.find((p) => p.piece === SHIPPING_BOX_PIECE)
    const top = { x: this.scale.width / 2, y: 0 }
    if (!box) return top
    const at = this.toScreen(tileToWorld(box.position.x, box.position.y, vec2()))
    const onScreen = at.x >= 0 && at.y >= 0 && at.x <= this.scale.width && at.y <= this.scale.height
    return onScreen ? at : top
  }

  private putToolDown(): void {
    this.painter.done()
    this.strip.hide()
    this.costTag.hide()
  }

  private stopFollowing(): void {
    this.cameras.main.stopFollow()
    this.followingPlayer = false
  }

  /** The camera follows the player again after a pan, as soon as the player walks. */
  private followPlayer(): void {
    if (this.followingPlayer) return
    this.followingPlayer = true
    this.cameras.main.startFollow(this.player.sprite, true, CAMERA_FOLLOW_LERP, CAMERA_FOLLOW_LERP)
  }
}

const CELL_CENTRE = 0.5
const cellOf = (u: number, v: number): Cell => ({ u: Math.floor(u), v: Math.floor(v) })
