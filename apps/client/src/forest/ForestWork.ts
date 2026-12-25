import {
  blockForest,
  checkBlow,
  FARM_MSG,
  FOREST_MSG,
  FOREST_TAKEN,
  FARM_REFUSAL,
  MATERIAL_ID,
  TREE_PLANT_ENERGY,
  WILD_FRAME,
  wildSheetOf,
  isGrownWildId,
  isTreeFrame,
  type Cell,
  type ForestGround,
  type PlantedPlace,
  type GameMap,
  type ForestEffect,
  type ForestResult,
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
import { FOREST_TEXT, WILD_HIT_FEEL, WILD_TEXT, TREE_TRUNK_LANDS_MS, type WildAction } from '../constants/wilds'
import type { Player } from '../entities/Player'
import { WildWork } from '../farm/WildWork'
import { WildEffects } from '../farm/WildEffects'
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
import type { TippingShadow } from '../world/TippingShadow'
import type { ScreenSpace } from '../farm/ScreenSpace'
const WOODS = { day: 'amb_morro_aves', dusk: 'amb_morro_cigarras', night: 'amb_morro_grilos', water: 'amb_morro_sapos' }
export const FOREST_SOUNDS = [
  SOUND.chop,
  SOUND.treeFalls,
  SOUND.treePlant,
  SOUND.logsLand,
  SOUND.stumpPulled,
  SOUND.toolTaken,
  SOUND.toolStowed,
]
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
  trees: Map<string, { stage: string; hits: number; u: number; v: number }>
  farmers: Map<string, FarmerView>
}
interface Root {
  image: Phaser.GameObjects.Image
  piece: MapPiece
  spot: WildSpot
  stage?: string | null
}

/** Shared tree stages come from the room, never from the local player's farm. */
export class ForestWork implements ChoreClearing {
  private readonly roots = new Map<number, Root>()
  private readonly look: WildEffects
  private readonly work: WildWork
  private seq = 0
  private wanted = ''
  /** The blow the server has not answered yet. */
  private pending: { seq: number; pieceId: number } | undefined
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
  ) {
    this.look = new WildEffects(scene, effects, () => {})
    map.pieces.forEach((piece, i) => {
      const spot = ground.spots.get(piece.id)
      if (spot) this.roots.set(piece.id, { image: images[i]!, piece, spot })
    })
    this.work = new WildWork(player, map.collision, ({ spot }) => {
      if (this.pending) return 'again'
      const seq = this.send(FOREST_MSG.work, { pieceId: spot.id, stage: this.wanted })
      this.pending = seq === undefined ? undefined : { seq, pieceId: spot.id }
      return this.pending ? 'again' : 'done'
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
      if (this.work.current?.spot.id === pieceId) this.work.clear()
      this.refused(refusal)
    })
  }
  /** Asks the server for one blow or one seed; the request's number, or undefined when it could not be sent. */
  private send(type: string, request: object): number | undefined {
    this.reporter.report(this.player.position, this.player.facing, false)
    const seq = ++this.seq
    return sendIfOpen(this.room, type, { seq, ...request }) ? seq : undefined
  }
  /** Asks to plant in a cell (ForestPlanting hears the answer). */
  plant({ u, v }: Cell): number | undefined {
    return this.send(FOREST_MSG.plant, { u, v })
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
      const planted = isGrownWildId(id)
      if (planted && !this.roots.has(id)) this.addPlanted({ id, u, v }, stage)
      const root = this.roots.get(id)
      if (!root || root.stage === (stage || null)) continue
      const initial = root.stage === undefined && !(planted && this.synced)
      if (planted && needsNewImage(root, stage)) this.redraw(root, stage)
      const { piece, image, spot } = root
      changed = true
      root.stage = stage || null
      this.interactions.removePiece(piece.id)
      this.look.stopShiver(image)
      image.setVisible(!!stage)
      if (!stage) {
        this.shadows.replace(piece.id, null)
        continue
      }
      const look = treeLook(stage, piece.id)
      const loop = PIECE_LOOPS[look]
      if (image instanceof Phaser.GameObjects.Sprite) {
        if (loop && this.scene.anims.exists(loop)) image.play({ key: loop, startFrame: 0 })
        else image.stop()
      }
      if (!loop || !(image instanceof Phaser.GameObjects.Sprite)) image.setFrame(look)
      image.setName(look)
      this.shadows.replace(
        piece.id,
        shadowStampOf(this.scene.textures.get(PIECES_ATLAS_KEY), look, piece, image.x, image.y),
      )
      if (planted || !initial) this.occlusion.redrawn(image)
      if (wildSheetOf(stage)) this.interactions.addPiece({ ...piece, piece: stage }, image)
      if (!initial) {
        if (isTreeFrame(stage)) this.look.treeGrew(image, spot.position)
        else if (stage === WILD_FRAME.seedHole || stage === WILD_FRAME.seedSapling)
          this.look.appear(image, spot.position, stage)
      }
    }
    this.synced = true
    if (!changed) return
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
      if (!isGrownWildId(id) || trees.has(String(id))) continue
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
    this.look.stopShiver(image)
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
    const hits = (this.room.state as ForestView).trees.get(String(pieceId))?.hits ?? 0
    return { refusal: checkBlow(doc, sheet, this.store.now()), energy: (sheet.hits - hits) * sheet.energyPerHit }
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
  private animate({ pieceId, playerId, cut }: ForestEffect) {
    const own = playerId === this.store.doc.id
    if (own) {
      const at = this.space.toScreen(this.player.sprite)
      this.feedback.emit('worked', {
        energy: cut ? wildSheetOf(cut.stage)!.energyPerHit : TREE_PLANT_ENERGY,
        screenX: at.x,
        screenY: at.y,
      })
      if (cut) this.player.holdPose(WILD_HIT_FEEL.holdMs)
    }
    if (!cut) {
      this.audio.play(SOUND.treePlant)
      return
    }
    const root = this.roots.get(pieceId)
    if (!root) return
    const { spot, image } = root
    const farmer = own
      ? this.player.position
      : ([...(this.room.state as ForestView).farmers.values()].find((p) => p.playerId === playerId) ?? spot.position)
    if (!cut.felled) {
      this.audio.playInRow(SOUND.chop)
      this.look.trunkHit(image, spot, farmer)
      return
    }
    if (own && this.work.current?.spot.id === pieceId) this.work.pieceDown()
    let away = 1
    if (cut.standing) {
      this.audio.playInRow(SOUND.chop)
      this.audio.play(SOUND.treeFalls)
      away = this.look.treeFalls(cut.stage, spot, farmer, this.liftShadow(root, cut.stage))
    } else {
      this.audio.play(SOUND.stumpPulled)
      this.look.stumpPulled(cut.stage, spot, farmer)
    }
    if (!own) return
    this.scene.time.delayedCall(cut.standing ? TREE_TRUNK_LANDS_MS : 0, () => {
      for (const drop of cut.drops) {
        const fly = (point: { x: number; y: number }) => {
          const at = this.space.toScreen(point)
          this.feedback.emit('collected', { iconId: drop.itemId, screenX: at.x, screenY: at.y })
        }
        if (drop.itemId === MATERIAL_ID.lenha) {
          this.audio.play(SOUND.logsLand)
          this.look.logsTumble(spot, away, drop.qty, fly)
        } else fly(image)
      }
    })
  }
  /** The shadow of a tree felled now, to go down with it: the room says so before its state shows the stump. */
  private liftShadow({ spot, stage }: Root, felled: string): TippingShadow | undefined {
    const stamp = stage === felled ? this.shadows.stampOf(spot.id) : undefined
    if (!stamp) return undefined
    this.shadows.replace(spot.id, null)
    return this.shadows.tipping(stamp)
  }
  update(ms: number) {
    this.work.update(ms)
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
