import {
  blockForest,
  checkBlow,
  DEED,
  FARM_MSG,
  FOREST_MSG,
  rainSketchUnlocked,
  FOREST_TAKEN,
  FARM_REFUSAL,
  TREE_PLANT_ENERGY,
  WILD_FRAME,
  blowsLeft,
  wildSheetOf,
  isGrownWildId,
  isBigTreeFrame,
  isSeedSapling,
  isTreeFrame,
  tileToWorld,
  vec2,
  type Cell,
  type CutResult,
  type Vec2,
  type ForestGround,
  type PlantedPlace,
  type GameMap,
  type ForestEffect,
  type ForestResult,
  type ForestSowing,
  type TreeSeedId,
  type FarmerView,
  type MapPiece,
  type WildSpot,
  plantedFootOf,
  type FarmRefusal,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import type { GameAudio, LevelLoop } from '../audio/GameAudio'
import type { ChoreClearing, ClearingQuote, ClearingRefusal } from '../chores/FarmerChores'
import { refuseThing } from '../chores/refuseThing'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { SOUND } from '../constants/audio'
import { ACTION, GROUND_TARGET } from '../constants/interaction'
import { PIECE_LOOPS } from '../constants/motion'
import { FOREST_SEED_SEEN_MS, FOREST_TEXT, WILD_TEXT, type WildAction } from '../constants/wilds'
import type { Player } from '../entities/Player'
import type { OthersDeeds } from '../farm/OthersDeeds'
import { PieceXp } from '../farm/PieceXp'
import { CHOP_SOUNDS, TreeChop, type Blow, type Felling } from '../farm/TreeChop'
import { WildEffects } from '../farm/WildEffects'
import { WildWork, type BlowResult } from '../farm/WildWork'
import type { WorkEffects } from '../farm/WorkEffects'
import type { Interactable } from '../interaction/Interactable'
import type { Interactions } from '../interaction/Interactions'
import { onRoomMessage } from '../net/onRoomMessage'
import type { PositionReporter } from '../net/PositionReporter'
import { sendIfOpen } from '../net/sendIfOpen'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import type { OcclusionFade } from '../world/OcclusionFade'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'
import { treeLook } from '../world/pieceName'
import { windOver } from '../world/SceneWind'
import { ForestVisitor, type VisitorObserver } from './ForestVisitor'
import type { ScreenSpace } from '../farm/ScreenSpace'
const WOODS = { day: 'amb_morro_aves', dusk: 'amb_morro_cigarras', night: 'amb_morro_grilos', water: 'amb_morro_sapos' }
export const FOREST_SOUNDS = [...CHOP_SOUNDS, SOUND.treePlant, SOUND.toolTaken, SOUND.toolStowed]
const REFUSAL_TEXT: Readonly<Record<string, string>> = {
  [FOREST_TAKEN]: FOREST_TEXT.alreadyFelled,
  [FARM_REFUSAL.noSeed]: FOREST_TEXT.noSeed,
  [FARM_REFUSAL.toolTooWeak]: FOREST_TEXT.weakAxe,
  [FARM_REFUSAL.noRoomForTree]: WILD_TEXT.treeNeedsRoom,
  [FARM_REFUSAL.closesTheWay]: WILD_TEXT.treeClosesWay,
}
/** A seed marked and still to be planted has no id yet. */
const SOWN_ID = -1
interface ForestView {
  visitorTree: number
  visitorHidden: boolean
  trees: Map<string, { stage: string; hits: number; u: number; v: number }>
  farmers: Map<string, FarmerView>
}
interface Root {
  image: Phaser.GameObjects.Image
  piece: MapPiece
  spot: WildSpot
  stage?: string | null
  /** What the room's state still says stands here, when the last blow was shown ahead of it. */
  felled?: string
}

/** Shared tree stages come from the room, never from the local player's farm. */
export class ForestWork implements ChoreClearing {
  private readonly visitor: ForestVisitor
  private readonly roots = new Map<number, Root>()
  private readonly look: WildEffects
  private readonly chop: TreeChop
  private readonly xp: PieceXp
  private readonly work: WildWork
  private seq = 0
  private wanted = ''
  /** The blow the server has not answered yet; `isShown` once its bite was seen and heard. */
  private pending: { seq: number; pieceId: number; isShown: boolean } | undefined
  private free: readonly Cell[] = []
  /** The hill as it was on arriving is on screen: what changes now pops up. */
  private synced = false
  private bed?: string
  private frogs?: LevelLoop
  constructor(
    private scene: Phaser.Scene,
    private room: Room,
    private store: PlayerStore,
    private player: Player,
    private map: GameMap,
    images: Phaser.GameObjects.Image[],
    private shadows: GroundShadows,
    private interactions: Interactions,
    private audio: GameAudio,
    private toast: Toast,
    private reporter: PositionReporter,
    private feedback: GameFeedback,
    private space: ScreenSpace,
    effects: WorkEffects,
    private occlusion: OcclusionFade,
    private ground: ForestGround,
    /** The ground seeds can go in changed. */
    private onGroundChanged: () => void,
    /** What everyone else on the hill does. */
    private others: OthersDeeds,
    visitorBand: VisitorObserver['band'],
  ) {
    this.visitor = new ForestVisitor(scene, {
      band: visitorBand,
      seen: (tree, view) => {
        if (!rainSketchUnlocked(store.doc.story.seen)) sendIfOpen(room, FOREST_MSG.sawVisitor, { tree, view })
      },
      call: {
        player: store.doc.id,
        prepare: () => audio.load([SOUND.biluClicks]),
        ready: () => scene.cache.audio.exists(SOUND.biluClicks),
        play: () => audio.play(SOUND.biluClicks),
      },
    })
    this.look = new WildEffects(scene, effects, () => {})
    this.chop = new TreeChop({
      scene,
      effects,
      audio,
      feedback,
      toast,
      player,
      toScreen: (world) => space.toScreen(world),
      imageOf: (id) => this.roots.get(id)?.image,
      falling: (tree) => occlusion.falling(tree),
    })
    this.xp = new PieceXp(feedback)
    map.pieces.forEach((piece, i) => {
      const spot = ground.spots.get(piece.id)
      if (spot) this.roots.set(piece.id, { image: images[i]!, piece, spot })
    })
    this.work = new WildWork(
      player,
      () => map.collision,
      ({ spot }) => this.strike(spot),
      {
        standsFor: ({ spot }) => this.chop.standsFor(spot, this.stageOf(spot.id)),
      },
    )
    this.others.changes(DEED.plantTree, ({ at }) => {
      const { x, y } = tileToWorld(at.x, at.y, vec2())
      occlusion.reveal(x, y, FOREST_SEED_SEEN_MS)
      this.sync()
    })
    this.sync()
    onRoomMessage(room, FARM_MSG.doc, () => {
      this.pending = undefined
    })
    const update = () => this.sync()
    room.onStateChange(update)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => room.onStateChange.remove(update))
    onRoomMessage<ForestEffect>(room, FOREST_MSG.done, (m) => this.animate(m))
    onRoomMessage<ForestResult>(room, FOREST_MSG.result, ({ seq, refusal }) => {
      if (seq !== this.pending?.seq) return
      const { pieceId } = this.pending
      this.pending = undefined
      if (!refusal) return
      // He may be on his way to the next tree by now.
      if (this.work.current?.spot.id === pieceId) this.work.pieceDown()
      this.refused(refusal)
    })
  }
  /** The axe reaches the tree: the server is asked, and the bite the rules foresee shows now, not on its answer. */
  private strike(spot: WildSpot): BlowResult {
    if (this.pending) return 'again'
    const seq = this.send(FOREST_MSG.work, { pieceId: spot.id, stage: this.wanted })
    if (seq === undefined) return 'done'
    const shown = this.showOwnBite(spot)
    this.pending = { seq, pieceId: spot.id, isShown: shown === 'bite' }
    return shown === 'glance' ? 'glanced' : 'again'
  }
  /** Shows this player's blow by the rules the server judges it with; undefined when it will refuse it for another reason. */
  private showOwnBite(spot: WildSpot): 'bite' | 'glance' | undefined {
    const sheet = wildSheetOf(this.wanted)
    if (!sheet || this.stageOf(spot.id) !== this.wanted) return undefined
    const refusal = checkBlow(this.store.doc, sheet, this.store.now())
    if (refusal === FARM_REFUSAL.toolTooWeak) {
      this.chop.glance(spot)
      return 'glance'
    }
    if (refusal) return undefined
    this.chop.bite(spot, this.chop.ownBlow, blowsLeft(this.store.doc, sheet, this.hitsOn(spot.id)) === 1)
    return 'bite'
  }
  private hitsOn(pieceId: number): number {
    return (this.room.state as ForestView).trees.get(String(pieceId))?.hits ?? 0
  }
  /** Asks the server for one blow or one seed; the request's number, or undefined when it could not be sent. */
  private send(type: string, request: object): number | undefined {
    this.reporter.report(this.player.position, this.player.facing, false)
    const seq = ++this.seq
    return sendIfOpen(this.room, type, { seq, ...request }) ? seq : undefined
  }
  /** Asks to plant in a cell (ForestPlanting hears the answer). */
  plant({ u, v }: Cell, seedId: TreeSeedId): number | undefined {
    return this.send(FOREST_MSG.plant, { u, v, seedId } satisfies Omit<ForestSowing, 'seq'>)
  }
  /** The cells a tree seed can go in now. */
  get freeCells(): readonly Cell[] {
    return this.free
  }
  /** Why a seed cannot go in the cell, with the seeds marked before it (`sown`) in the ground, or null. */
  seedRefusal(cell: Cell, sown: readonly Cell[]): FarmRefusal | null {
    const seeds = sown.map((place) => ({ id: SOWN_ID, ...plantedFootOf(place) }))
    return this.ground.room(this.isEmpty, [...this.plantedPlaces(), ...seeds]).refusal(cell)
  }
  /** Says why the server refused a blow or a seed. */
  refused(refusal: string): void {
    const { audio, feedback } = this
    const at = this.space.toScreen(this.player.sprite)
    if (refusal === FARM_REFUSAL.noEnergy) return void feedback.emit('noEnergy', {})
    if (refusal === FARM_REFUSAL.bagFull) return void feedback.emit('bagFull', { screenX: at.x, screenY: at.y })
    audio.play(SOUND.denied)
    this.toast.show(REFUSAL_TEXT[refusal] ?? FOREST_TEXT.tooFar)
  }
  private sync() {
    const { trees } = this.room.state as ForestView
    let changed = this.dropPulled(trees)
    for (const [key, { stage, u, v }] of trees) {
      const id = Number(key)
      if (this.others.holds(id)) continue
      const planted = isGrownWildId(id)
      if (planted && !this.roots.has(id)) this.addPlanted({ id, u, v }, stage)
      const root = this.roots.get(id)
      if (!root || root.felled === stage) continue
      root.felled = undefined
      if (root.stage === (stage || null)) continue
      const initial = root.stage === undefined && !(planted && this.synced)
      this.show(root, stage || null, planted || !initial)
      changed = true
      if (initial || !stage) continue
      const { image, spot } = root
      if (isTreeFrame(stage)) this.look.treeGrew(image, spot.position)
      else if (stage === WILD_FRAME.seedHole || isSeedSapling(stage)) this.look.appear(image, spot.position, stage)
    }
    this.synced = true
    if (changed) this.groundChanged()
  }
  /** Shows what stands on a root now; `isNew` when its picture was not there as the hill was built. */
  private show(root: Root, stage: string | null, isNew = true): void {
    if (stage && isGrownWildId(root.spot.id) && needsNewImage(root, stage)) this.redraw(root, stage)
    const { piece, image } = root
    root.stage = stage
    this.interactions.removePiece(piece.id)
    this.chop.look.stopShiver(image)
    image.setVisible(!!stage)
    if (!stage) {
      this.shadows.replace(piece.id, null)
      return
    }
    const look = treeLook(stage, piece.id)
    const loop = PIECE_LOOPS[look]
    if (image instanceof Phaser.GameObjects.Sprite) {
      if (loop && this.scene.anims.exists(loop)) windOver(this.scene).sway(image, loop, { fromRest: true })
      else image.stop()
    }
    if (!loop || !(image instanceof Phaser.GameObjects.Sprite)) image.setFrame(look)
    image.setName(look)
    this.shadows.replace(
      piece.id,
      shadowStampOf(this.scene.textures.get(PIECES_ATLAS_KEY), look, piece, image.x, image.y),
    )
    if (isNew) this.occlusion.redrawn(image)
    if (wildSheetOf(stage)) this.interactions.addPiece({ ...piece, piece: stage }, image)
  }
  /** What stands on the hill changed: where one walks and where seeds go. */
  private groundChanged(): void {
    const planted = this.plantedPlaces()
    blockForest(
      this.map,
      this.isEmpty,
      planted.map((tree) => this.ground.pieceOf(tree)),
    )
    this.free = this.ground.room(this.isEmpty, planted).cells
    this.onGroundChanged()
  }
  /** Whether one of the hill's own places has no tree, stump or seed. */
  private readonly isEmpty = (id: number) => this.roots.get(id)?.stage === null
  private plantedPlaces(): PlantedPlace[] {
    const places: PlantedPlace[] = []
    for (const { spot } of this.roots.values())
      if (isGrownWildId(spot.id)) places.push({ id: spot.id, u: spot.position.x, v: spot.position.y })
    return places
  }
  /** Someone's tree on open grass: an image of its own, off the map's pieces. */
  private addPlanted(place: PlantedPlace, stage: string): void {
    const piece = this.ground.pieceOf(place, stage)
    const { x, y } = piece.position
    const spot = { id: place.id, frame: stage, position: piece.position, u: Math.floor(x), v: Math.floor(y) }
    this.roots.set(place.id, { piece, spot, image: addPieceImage(this.scene, piece) })
  }
  /** Planted trees whose stump was pulled leave the hill. */
  private dropPulled(trees: ForestView['trees']): boolean {
    let dropped = false
    for (const [id, { image }] of this.roots) {
      if (!isGrownWildId(id) || trees.has(String(id)) || this.others.holds(id)) continue
      this.forget(id, image)
      this.shadows.replace(id, null)
      this.roots.delete(id)
      dropped = true
    }
    return dropped
  }
  /** A planted tree starts or stops swaying: its image is made anew. */
  private redraw(root: Root, stage: string): void {
    this.forget(root.spot.id, root.image)
    root.image = addPieceImage(this.scene, { ...root.piece, piece: stage })
  }
  private forget(id: number, image: Phaser.GameObjects.Image): void {
    this.chop.look.stopShiver(image)
    this.interactions.removePiece(id)
    this.occlusion.remove(image)
    image.destroy()
  }
  get isBusy(): boolean {
    return this.work.isBusy
  }
  get isSwinging(): boolean {
    return this.work.isSwinging
  }
  stageOf(pieceId: number): string | null {
    return this.roots.get(pieceId)?.stage ?? null
  }
  /** "Cortar" on a tree or its stump: the farmer goes and strikes it until the server says it fell. */
  order(pieceId: number, action: WildAction): boolean {
    const root = this.roots.get(pieceId)
    if (!root?.stage) return false
    this.wanted = root.stage
    const setsOff = this.work.start({ spot: root.spot, action, solid: true })
    if (!setsOff) this.audio.play(SOUND.denied)
    return setsOff
  }
  stop(): void {
    this.work.clear()
  }
  /** What it takes to bring a tree down, on top of the blows others gave it. */
  quote(pieceId: number): ClearingQuote {
    const sheet = wildSheetOf(this.stageOf(pieceId) ?? '')
    if (!sheet) return { refusal: FARM_REFUSAL.nothingToCut, energy: 0 }
    const { doc } = this.store
    const hitsLeft = blowsLeft(doc, sheet, this.hitsOn(pieceId))
    return { refusal: checkBlow(doc, sheet, this.store.now()), energy: hitsLeft * sheet.energyPerHit }
  }
  refuse(pieceId: number, refusal: ClearingRefusal): void {
    const root = this.roots.get(pieceId)
    if (!root) return
    const { scene, audio, feedback, space } = this
    const thing = { image: root.image, foot: root.spot.position, needs: wildSheetOf(root.stage ?? '') }
    refuseThing({ scene, audio, feedback, toScreen: (world) => space.toScreen(world) }, thing, refusal)
  }
  actions(target: Interactable): Interactable {
    const { x, y } = target.tile
    const free = this.free.some(({ u, v }) => u === Math.floor(x) && v === Math.floor(y))
    if (!free || target.target !== GROUND_TARGET) return target
    return { ...target, actions: [ACTION.walk, ACTION.plantTree] }
  }
  /** A blow or a seed the server took, this player's or another's. */
  private animate({ pieceId, playerId, cut }: ForestEffect) {
    const isOwn = playerId === this.store.doc.id
    if (isOwn) this.worked(cut ? wildSheetOf(cut.stage)!.energyPerHit : TREE_PLANT_ENERGY)
    const seat = isOwn ? undefined : this.seatOf(playerId)
    if (!cut) {
      // Another player's seed goes in as they are seen to plant it.
      if (isOwn) this.audio.play(SOUND.treePlant)
      return
    }
    const root = this.roots.get(pieceId)
    if (!root) return
    if (isOwn) this.ownBlowTaken(root, cut)
    else {
      const deed = { action: DEED.chop, at: root.spot.position, pieceId, isLast: cut.felled }
      this.others.play(seat?.sessionId, deed, (_deed, blow) => this.othersBlowLands(root, cut, blow))
    }
  }
  private worked(energy: number): void {
    const at = this.space.toScreen(this.player.sprite)
    this.feedback.emit('worked', { energy, screenX: at.x, screenY: at.y })
  }
  /** The server took this player's blow: its bite showed as the axe struck, what it brings down shows now. */
  private ownBlowTaken(root: Root, cut: CutResult): void {
    const { spot } = root
    const blow = this.chop.ownBlow
    if (this.pending?.pieceId !== spot.id || !this.pending.isShown) this.chop.bite(spot, blow, cut.felled)
    // The blow comes before the doc it changed.
    const level = this.store.doc.progress.level + cut.levelsGained
    this.xp.add(spot.id, { xp: cut.xp, levelsGained: cut.levelsGained, level }, cut.felled, () => this.onScreen(spot))
    if (!cut.felled) return
    this.others.drop(spot.id)
    if (this.work.current?.spot.id === spot.id) this.work.pieceDown()
    this.bringDown(root, cut, blow)
    this.chop.breakUp(spot, cut.drops)
  }
  private othersBlowLands(root: Root, cut: CutResult, blow: Blow): void {
    this.chop.bite(root.spot, blow, cut.felled)
    if (cut.felled) {
      this.xp.down(root.spot.id, () => this.onScreen(root.spot))
      this.bringDown(root, cut, blow)
    }
    this.sync()
  }
  /** The last blow: the hill shows what it left at once, ahead of the room's state, and what stood there comes down. */
  private bringDown(root: Root, felling: Felling, blow: Blow): void {
    const stamp = root.stage === felling.stage ? this.shadows.stampOf(root.spot.id) : undefined
    this.show(root, felling.standing)
    root.felled = felling.stage
    this.groundChanged()
    this.chop.bringDown(root.spot, felling, blow, () => stamp && this.shadows.tipping(stamp))
  }
  /** Where a player is on the hill now, and on which seat. */
  private seatOf(playerId: string): { sessionId: string; farmer: FarmerView } | undefined {
    for (const [sessionId, farmer] of (this.room.state as ForestView).farmers)
      if (farmer.playerId === playerId) return { sessionId, farmer }
    return undefined
  }
  private onScreen({ position }: WildSpot): Vec2 {
    return this.space.toScreen(tileToWorld(position.x, position.y, vec2()))
  }
  hideVisitor(): void {
    this.visitor.clear()
  }
  update(ms: number, paused = false) {
    this.work.update(ms, paused)
    const { visitorTree, visitorHidden } = this.room.state as ForestView
    const root = this.roots.get(visitorTree)
    if (root?.stage && isBigTreeFrame(root.stage))
      this.visitor.update(root.image, visitorTree, visitorHidden, this.store.now(), ms)
    else this.visitor.clear()
  }
  ambience(minute: number) {
    const dusk = minute >= 17 * 60 && minute < 19 * 60
    const night = minute < 6 * 60 || minute >= 19 * 60
    const bed = dusk ? WOODS.dusk : night ? WOODS.night : WOODS.day
    if (this.bed !== bed) {
      this.bed = bed
      this.audio.load(night ? [bed, WOODS.water] : [bed])
      this.audio.playAmbience(bed)
    }
    if (night && !this.frogs) this.frogs = this.audio.levelLoop(WOODS.water)
    // Heavy rain covers the frogs as it does the crickets.
    const near = Math.max(0, 1 - Math.abs(this.player.position.x - 5) / 12)
    this.frogs?.setLevel(night ? near * this.audio.ambienceKept : 0)
  }
}

/** Whether a planted tree's image cannot simply take the new frame: one of the two sways. */
function needsNewImage({ image, spot, stage: before }: Root, stage: string): boolean {
  const sways = PIECE_LOOPS[treeLook(stage, spot.id)] !== undefined
  return before !== undefined && (image instanceof Phaser.GameObjects.Sprite || sways)
}
