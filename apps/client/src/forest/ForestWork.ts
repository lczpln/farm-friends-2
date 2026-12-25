import {
  blockForest,
  FARM_MSG,
  FOREST_MSG,
  FOREST_TAKEN,
  FARM_REFUSAL,
  MATERIAL_ID,
  TREE_PLANT_ENERGY,
  WILD_FRAME,
  wildSheetOf,
  wildSpotsOf,
  isTreeFrame,
  type GameMap,
  type ForestEffect,
  type ForestResult,
  type FarmerView,
  type MapPiece,
  type WildSpot,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import type { GameAudio, LevelLoop } from '../audio/GameAudio'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { SOUND } from '../constants/audio'
import { ACTION, type ActionId } from '../constants/interaction'
import { PIECE_LOOPS } from '../constants/motion'
import { WILD_HIT_FEEL, TREE_TRUNK_LANDS_MS } from '../constants/wilds'
import type { Player } from '../entities/Player'
import { WildWork } from '../farm/WildWork'
import { WildEffects } from '../farm/WildEffects'
import { WorkEffects } from '../farm/WorkEffects'
import type { Interactable } from '../interaction/Interactable'
import type { Interactions } from '../interaction/Interactions'
import { onRoomMessage } from '../net/onRoomMessage'
import type { PositionReporter } from '../net/PositionReporter'
import { sendIfOpen } from '../net/sendIfOpen'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import { shadowStampOf } from '../world/PieceLayer'
import { treeLook } from '../world/pieceName'
import type { ScreenSpace } from '../farm/ScreenSpace'
const WOODS = { day: 'amb_morro_aves', dusk: 'amb_morro_cigarras', night: 'amb_morro_grilos', water: 'amb_morro_sapos' }
export const FOREST_SOUNDS = [SOUND.chop, SOUND.treeFalls, SOUND.treePlant, SOUND.logsLand, SOUND.stumpPulled]
interface ForestView {
  trees: Map<string, { stage: string; hits: number }>
  farmers: Map<string, FarmerView>
}
interface Root {
  image: Phaser.GameObjects.Image
  piece: MapPiece
  spot: WildSpot
  stage?: string | null
}

/** Shared tree stages come from the room, never from the local player's farm. */
export class ForestWork {
  private readonly roots = new Map<number, Root>()
  private readonly spots
  private readonly look: WildEffects
  private readonly work: WildWork
  private seq = 0
  private wanted: string | null = null
  private pending = 0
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
  ) {
    this.spots = wildSpotsOf(map)
    this.look = new WildEffects(scene, new WorkEffects(scene), () => {})
    map.pieces.forEach((piece, i) => {
      const spot = this.spots.get(piece.id)
      if (spot) this.roots.set(piece.id, { image: images[i]!, piece, spot })
    })
    this.work = new WildWork(player, map.collision, ({ spot }) => {
      if (this.pending) return 'again'
      reporter.report(player.position, player.facing, false)
      this.pending = ++this.seq
      if (!sendIfOpen(room, FOREST_MSG.work, { seq: this.seq, pieceId: spot.id, stage: this.wanted })) {
        this.pending = 0
        return 'done'
      }
      return this.wanted === null ? 'done' : 'again'
    })
    this.sync()
    onRoomMessage(room, FARM_MSG.doc, () => {
      this.pending = 0
    })
    const update = () => this.sync()
    room.onStateChange(update)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => room.onStateChange.remove(update))
    onRoomMessage<ForestEffect>(room, FOREST_MSG.done, (m) => this.animate(m))
    onRoomMessage<ForestResult>(room, FOREST_MSG.result, ({ seq, refusal }) => {
      if (seq !== this.pending) return
      this.pending = 0
      if (!refusal) return
      this.work.clear()
      const at = this.space.toScreen(this.player.sprite)
      if (refusal === FARM_REFUSAL.noEnergy) return feedback.emit('noEnergy', {})
      if (refusal === FARM_REFUSAL.bagFull) return feedback.emit('bagFull', { screenX: at.x, screenY: at.y })
      audio.play(SOUND.denied)
      toast.show(
        refusal === FOREST_TAKEN
          ? 'Alguém já derrubou essa'
          : refusal === FARM_REFUSAL.noSeed
            ? 'Falta uma semente de árvore'
            : refusal === FARM_REFUSAL.toolTooWeak
              ? 'Precisa de machado de bronze'
              : 'Chegue mais perto',
      )
    })
  }
  private sync() {
    let changed = false
    for (const [key, { stage }] of (this.room.state as ForestView).trees) {
      const root = this.roots.get(Number(key))
      if (!root || root.stage === (stage || null)) continue
      const { piece, image, spot } = root
      const initial = root.stage === undefined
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
      if (wildSheetOf(stage)) this.interactions.addPiece({ ...piece, piece: stage }, image)
      if (!initial) {
        if (isTreeFrame(stage)) this.look.treeGrew(image, spot.position)
        else if (stage === WILD_FRAME.seedHole || stage === WILD_FRAME.seedSapling)
          this.look.appear(image, spot.position, stage)
      }
    }
    if (changed) blockForest(this.map, (id) => this.roots.get(id)?.stage === null)
  }
  /** Whether the farmer is walking to or swinging at a tree. */
  get isBusy(): boolean {
    return this.work.isBusy
  }
  actions(target: Interactable): Interactable {
    const { x, y } = target.tile
    const free = this.spots.inCell(Math.floor(x), Math.floor(y)).find((s) => this.roots.get(s.id)?.stage === null)
    if (!free || target.pieceId) return target
    return { ...target, pieceId: free.id, actions: [ACTION.walk, ACTION.plantTree] }
  }
  act(id: number, action: ActionId) {
    const root = this.roots.get(id)
    if (!root || root.stage === undefined) return
    if (action !== ACTION.chop && action !== ACTION.plantTree) return
    if ((root.stage === null) !== (action === ACTION.plantTree)) return
    this.wanted = root.stage
    if (!this.work.start({ spot: root.spot, action: this.wanted ? ACTION.chop : ACTION.gather, solid: true }))
      this.audio.play(SOUND.denied)
  }
  private animate({ pieceId, playerId, cut }: ForestEffect) {
    const root = this.roots.get(pieceId)
    if (!root) return
    const own = playerId === this.store.doc.id
    const { spot, image } = root
    const farmer = own
      ? this.player.position
      : ([...(this.room.state as ForestView).farmers.values()].find((p) => p.playerId === playerId) ?? spot.position)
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
    if (!cut.felled) {
      this.audio.playInRow(SOUND.chop)
      this.look.trunkHit(image, spot, farmer)
      return
    }
    if (own && this.work.current?.spot.id === pieceId) this.work.clear()
    let away = 1
    if (cut.standing) {
      this.audio.playInRow(SOUND.chop)
      this.audio.play(SOUND.treeFalls)
      away = this.look.treeFalls(cut.stage, spot, farmer)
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
  update(ms: number) {
    this.work.update(ms)
  }
  cancel() {
    this.work.clear()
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
