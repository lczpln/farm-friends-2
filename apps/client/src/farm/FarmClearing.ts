import {
  checkCut,
  FARM_COMMAND,
  FARM_REFUSAL,
  farmContext,
  MATERIAL_ID,
  WILD_FRAME,
  WILD_TOOL,
  tileToWorld,
  vec2,
  fallenFootOf,
  fallenRootOf,
  fallenTreeLookOf,
  isFallenTree,
  isTreeFrame,
  wildSheetOf,
  type CommandOutcome,
  type FarmCommand,
  type FarmRefusal,
  type GameMap,
  type GroundPolygon,
  type MapPiece,
  type PlayerCommand,
  type Vec2,
  type WildDrop,
  type WildSheet,
  wildNow,
  wildSpotOf,
  wildWorkFootOf,
  type WildSpot,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { WEATHER_SOUND } from '../constants/weather'
import { ACTION, BAG_FULL_SHAKE } from '../constants/interaction'
import { shakeFeel } from '../ui/kit/feel'
import {
  LOGS_TUMBLE_FEEL,
  needTierText,
  toolTierIcon,
  TOO_WEAK_FEEL,
  ROCK_BREAK_FEEL,
  ROCK_HIT_FEEL,
  SLASH_FEEL,
  TREE_TRUNK_LANDS_MS,
  TRUNK_SPLIT_FEEL,
  WEEDS_LANDS_MS,
  WILD_HIT_FEEL,
  WILD_TEXT,
  type WildAction,
} from '../constants/wilds'
import type { ChoreClearing, ClearingQuote } from '../chores/FarmerChores'
import type { Player } from '../entities/Player'
import type { GameAudio } from '../audio/GameAudio'
import type { GameFeedback } from '../state/GameFeedback'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import type { ShadowStamp } from '../world/pieceShadow'
import { FarmWilds, type WildStagesView } from './FarmWilds'
import type { FarmSession } from './FarmSession'
import { WildEffects } from './WildEffects'
import { WildWork, type BlowResult, type WildJob } from './WildWork'
import { XpTally } from './XpTally'
import type { WorkEffects } from './WorkEffects'

/** What the clearing work needs from the farm scene. */
export interface ClearingParts {
  /** The garden fence's footprints now (#139), which block the ground with the wild things. */
  fence: () => readonly GroundPolygon[]
  /** Whether the bridge is mended (#272), so its deck blocks nothing. */
  bridgeOpen: () => boolean
  bicaLevel: () => number
  scene: Phaser.Scene
  session: FarmSession
  map: GameMap
  pieceImages: readonly Phaser.GameObjects.Image[]
  shadows: GroundShadows
  player: Player
  effects: WorkEffects
  audio: GameAudio
  feedback: GameFeedback
  toast: Toast
  /** The room's view of the farm, for a visitor (cut pieces come from it). */
  roomView?: WildStagesView
  /** A world point on the screen. */
  toScreen: (world: Vec2) => Vec2
  /** Shakes a few leaves loose from a struck tree's crown. */
  shakeLeavesLoose: (tree: Phaser.GameObjects.Image) => void
  /** A wild piece stands at a new foot (tiles), for the tap targets that follow it. */
  placed: (pieceId: number, foot: Vec2) => void
  /** A wild thing grew by itself (#147): its new image takes taps. */
  added: (piece: MapPiece, image: Phaser.GameObjects.Image) => void
  /** A wild thing's image is new or shows another frame: it hides the farmer by its picture now. */
  redrawn: (image: Phaser.GameObjects.Image) => void
  /** A thing that grew is gone: its image takes no more taps and hides nobody. */
  removed: (pieceId: number, image: Phaser.GameObjects.Image) => void
  /** A refusal the plot work also answers (no energy). */
  refused: (refusal: FarmRefusal) => void
}

/**
 * Clearing the farm (Lucas 2026-12-10, thread "Cortar lenha e mato na fazenda"): the foice on tall weeds, the
 * machado on small trees and their stumps. Sends the farmer to the piece, lands each blow as an intent (the server
 * decides), and makes every blow read at a glance: the tree shudders and drops chips, falls with a creak and a crash,
 * weeds squash flat in a spray of blades, a stump is wrenched out; what fell flies to the bag on the server's word.
 */
export class FarmClearing implements ChoreClearing {
  readonly wilds: FarmWilds
  private readonly work: WildWork
  private readonly look: WildEffects
  private readonly screen = vec2()

  /** Where each cut clump's top landed (world px), until the server's answer shows what fell from it. */
  private readonly landedTops = new Map<number, Vec2>()
  /** Rocks bursting on screen: when the burst is over (scene ms), so the stones come out of it. */
  private readonly burstingRocks = new Map<number, number>()
  /** Trees falling on screen: when their trunk hits the ground (scene ms) and the side they fall to. */
  private readonly fallingTrees = new Map<number, { landsAt: number; away: number }>()
  /** Where each struck piece stood, until the server answers: a grown rock is gone from the doc once broken. */
  private readonly struck = new Map<number, WildSpot>()
  /** Each struck piece's Nível XP, summed blow by blow until it falls (#404). */
  private readonly xp = new Map<number, XpTally>()

  constructor(private readonly parts: ClearingParts) {
    const { session, map, pieceImages, shadows, player, scene, effects, roomView } = parts
    const source = roomView ? FarmWilds.fromRoom(roomView) : FarmWilds.fromDoc(session)
    this.look = new WildEffects(scene, effects, parts.shakeLeavesLoose, (id) => this.wilds.imageOf(id))
    this.wilds = new FarmWilds(map, session, pieceImages, shadows, source, scene, {
      placed: parts.placed,
      added: (piece, image, fresh) => {
        parts.added(piece, image)
        if (fresh) this.look.appear(image, piece.position, piece.piece)
      },
      redrawn: parts.redrawn,
      removed: parts.removed,
      grew: (spot, image, frame) => {
        if (isTreeFrame(frame)) this.look.treeGrew(image, spot.position)
        else this.look.appear(image, spot.position, frame)
      },
      fell: (spot, image, standing, shadow) => this.stormFelled(spot, image, standing, shadow),
      fence: parts.fence,
      bridgeOpen: parts.bridgeOpen,
      bicaLevel: parts.bicaLevel,
    })
    this.work = new WildWork(
      player,
      map.collision,
      (job) => this.land(job),
      (action) => {
        if (action === ACTION.cut) parts.audio.play(SOUND.scytheWhoosh)
      },
      false,
      () => parts.audio.play(SOUND.denied),
    )
    session.on('refused', (_refusal, command) => this.blowRefused(command))
  }

  get isBusy(): boolean {
    return this.work.isBusy
  }

  get isSwinging(): boolean {
    return this.work.isSwinging
  }

  /** "Roçar" or "Cortar" on a piece: the farmer goes and clears it. False when he does not set off. */
  order(pieceId: number, action: WildAction): boolean {
    const placed = this.placedSpot(pieceId)
    if (!placed) return false
    // A storm's trunk is worked from its root (#305): its foot lies in the middle of the trunk.
    const { session } = this.parts
    const foot = wildWorkFootOf(session.store.doc, session.ground, session.wilds, pieceId, session.store.now())
    const spot = foot ? { ...placed, position: foot } : placed
    // A full Bolsa refuses before the farmer walks or swings (#410).
    if (this.quote(pieceId).refusal === FARM_REFUSAL.bagFull) {
      this.refuse(pieceId, FARM_REFUSAL.bagFull)
      return false
    }
    const setsOff = this.work.start({ spot, action, solid: this.wilds.isSolid(pieceId) })
    if (!setsOff) this.parts.audio.play(SOUND.denied)
    return setsOff
  }

  /** What clearing a piece to the end would take now, by the rules each blow is judged with. */
  quote(pieceId: number): ClearingQuote {
    const { ground, wilds, fieldOrigin, store } = this.parts.session
    const now = store.now()
    const spot = this.placedSpot(pieceId)
    const standing = spot && wildNow(store.doc, ground, spot, now)
    const sheet = standing?.stage ? wildSheetOf(standing.stage) : undefined
    if (!standing || !sheet) return { refusal: FARM_REFUSAL.nothingToCut, energy: 0 }
    const context = farmContext({ doc: store.doc, ground, wilds, fieldOrigin }, now)
    return { refusal: checkCut(context, pieceId), energy: (sheet.hits - standing.hits) * sheet.energyPerHit }
  }

  /** Shows on a piece why it cannot be cleared: it shakes, and what is missing is said over its top. */
  refuse(pieceId: number, refusal: FarmRefusal): void {
    const { scene, feedback, audio } = this.parts
    const image = this.wilds.imageOf(pieceId)
    const spot = this.placedSpot(pieceId)
    // Its foot when it has no image.
    const top = image
      ? this.parts.toScreen({ x: image.x, y: image.y - image.displayHeight * image.originY })
      : spot && this.onScreen(spot.position)
    if (image) shakeFeel(scene, [image], BAG_FULL_SHAKE)
    if (!top) return
    const at = { screenX: top.x, screenY: top.y }
    const sheet = wildSheetOf(this.wilds.stageNow(pieceId) ?? '')
    if (refusal === FARM_REFUSAL.bagFull) feedback.emit('bagFull', at)
    else if (refusal === FARM_REFUSAL.noEnergy) feedback.emit('noEnergy', {})
    else if (refusal === FARM_REFUSAL.toolTooWeak && sheet?.tool) {
      const { tool, minTier } = sheet
      const note = {
        text: needTierText(minTier),
        iconId: toolTierIcon(tool, minTier),
        holdMs: TOO_WEAK_FEEL.noteHoldMs,
      }
      feedback.emit('toolMissing', { ...note, ...at })
    } else audio.play(SOUND.denied)
  }

  /** The wild spot where the doc has it standing now. */
  private placedSpot(pieceId: number): WildSpot | undefined {
    const { session } = this.parts
    return wildSpotOf(session.store.doc, session.wilds, pieceId, session.store.now())
  }

  stop(): void {
    this.work.clear()
  }

  update(deltaMs: number, paused = false): void {
    this.work.update(deltaMs, paused)
  }

  /** The doc or the room changed (an answer, time passing): pieces show what stands now. */
  sync(): void {
    this.wilds.sync()
  }

  /** The garden fence moved or a repair was finished: the ground blocks again. */
  reblockGround(): void {
    this.wilds.reblockGround()
  }

  /**
   * The server applied a blow of this player's: what fell (its dice: how much wood, a seed) flies to the bag from the
   * piece, and a found seed is told.
   */
  answered(command: FarmCommand, outcome: CommandOutcome): void {
    const cut = outcome.cut
    if (command.type !== FARM_COMMAND.cut || !cut) return
    this.tallyXp(cut.pieceId, cut.felled, outcome)
    if (!cut.felled) return
    const spot = this.struck.get(cut.pieceId) ?? this.placedSpot(cut.pieceId)
    this.struck.delete(cut.pieceId)
    if (!spot) return
    if (wildSheetOf(cut.stage)?.tool === WILD_TOOL.picareta) {
      this.rockBreaks(spot, cut.drops)
      return
    }
    if (cut.standing !== null) {
      this.treeBreaks(spot, cut.drops)
      return
    }
    // Cut weeds: what fell flies once their top has landed.
    const delayMs = spot.frame === WILD_FRAME.weeds ? WEEDS_LANDS_MS : 0
    this.parts.scene.time.delayedCall(delayMs, () => {
      // Cut weeds: what fell rises from where their top landed, beside the farmer, not from under his hat.
      const top = this.landedTops.get(spot.id)
      this.landedTops.delete(spot.id)
      const at = top ? this.parts.toScreen(top) : this.onScreen(spot.position)
      for (const drop of cut.drops) {
        this.parts.feedback.emit('harvested', { itemId: drop.itemId, qty: drop.qty, screenX: at.x, screenY: at.y })
        if (drop.itemId.startsWith('semente-')) this.parts.toast.show(WILD_TEXT.seedFound, drop.itemId)
      }
    })
  }

  /** The server refused a blow the prediction took: the piece stands as it was, so the farmer stops swinging at it. */
  private blowRefused(command: PlayerCommand | undefined): void {
    if (command?.type !== FARM_COMMAND.cut) return
    this.struck.delete(command.pieceId)
    if (this.work.current?.spot.id !== command.pieceId) return
    this.work.clear()
    this.parts.audio.play(SOUND.denied)
  }

  /** A blow's Nível XP adds up on its piece; it rises from the piece when it falls, or at once on a new Nível (#404). */
  private tallyXp(pieceId: number, felled: boolean, outcome: CommandOutcome): void {
    let tally = this.xp.get(pieceId)
    if (!tally) {
      tally = new XpTally(this.parts.feedback)
      this.xp.set(pieceId, tally)
    }
    const levelledUp = tally.add(outcome.xpGain)
    if (!felled && !levelledUp) return
    const spot = this.struck.get(pieceId) ?? this.placedSpot(pieceId)
    if (spot) tally.flush(this.onScreen(spot.position))
    else tally.clear()
    if (felled) this.xp.delete(pieceId)
  }

  /**
   * A felled tree's wood: when its trunk hits the ground (at once, if the answer came later) it breaks into one log
   * per lenha the server gave, and each log flies itself into the bag; anything else it dropped flies from the trunk.
   */
  private treeBreaks(spot: WildSpot, drops: readonly WildDrop[]): void {
    const { scene, feedback, toScreen } = this.parts
    const fall = this.fallingTrees.get(spot.id)
    this.fallingTrees.delete(spot.id)
    const delayMs = fall ? Math.max(0, fall.landsAt - scene.time.now) : 0
    scene.time.delayedCall(delayMs, () => {
      for (const drop of drops) {
        if (drop.itemId === MATERIAL_ID.lenha) {
          // The thuds come as the first logs touch the grass.
          scene.time.delayedCall(LOGS_TUMBLE_FEEL.hopMs, () => this.parts.audio.play(SOUND.logsLand))
          this.look.logsTumble(spot, fall?.away ?? 1, drop.qty, (at) => {
            const screen = toScreen(at)
            feedback.emit('collected', { iconId: LOGS_TUMBLE_FEEL.iconId, screenX: screen.x, screenY: screen.y })
          })
          continue
        }
        const at = this.onScreen(spot.position)
        feedback.emit('harvested', { itemId: drop.itemId, qty: drop.qty, screenX: at.x, screenY: at.y })
      }
    })
  }

  /**
   * A broken rock's stones: once its burst is over (at once, if the answer came later) one stone per pedra the server
   * gave hops out round it and flies itself into the bag; anything else it gave flies from where it stood.
   */
  private rockBreaks(spot: WildSpot, drops: readonly WildDrop[]): void {
    const { scene, feedback, toScreen, player } = this.parts
    const burstEnds = this.burstingRocks.get(spot.id) ?? 0
    this.burstingRocks.delete(spot.id)
    scene.time.delayedCall(Math.max(0, burstEnds - scene.time.now), () => {
      for (const drop of drops) {
        if (drop.itemId === MATERIAL_ID.pedra) {
          this.look.rockStones(spot, player.position, drop.qty, (at) => {
            const screen = toScreen(at)
            feedback.emit('collected', {
              iconId: ROCK_BREAK_FEEL.iconId,
              screenX: screen.x,
              screenY: screen.y,
              fromScale: ROCK_BREAK_FEEL.stoneScale,
            })
          })
          continue
        }
        const at = this.onScreen(spot.position)
        feedback.emit('harvested', { itemId: drop.itemId, qty: drop.qty, screenX: at.x, screenY: at.y })
      }
    })
  }

  /** A blow lands on the cycle's impact frame: send it, then show what it did. */
  private land(job: WildJob): BlowResult {
    const { session, audio, player, feedback, shadows } = this.parts
    const before = this.wilds.stageNow(job.spot.id)
    const shadow = shadows.stampOf(job.spot.id)
    const outcome = session.run({ type: FARM_COMMAND.cut, pieceId: job.spot.id })
    if (outcome.refusal || !outcome.cut || before === null) {
      const sheet = before === null ? undefined : wildSheetOf(before)
      if (outcome.refusal === FARM_REFUSAL.toolTooWeak) this.bounceOff(job)
      this.refused(outcome.refusal ?? FARM_REFUSAL.nothingToCut, sheet)
      return 'done'
    }
    const cut = outcome.cut
    if (cut.felled) this.struck.set(job.spot.id, job.spot)
    this.wilds.sync()
    const sheet = wildSheetOf(before)
    const at = this.onScreen(job.spot.position)
    feedback.emit('worked', { energy: sheet?.energyPerHit ?? 0, screenX: at.x, screenY: at.y })
    const farmer = player.position
    if (job.action === ACTION.gather) {
      audio.playInRow(SOUND.harvest)
      this.look.twigsPicked(before, job.spot, farmer)
    } else if (job.action === ACTION.cut) {
      audio.playInRow(SOUND.scythe)
      player.holdPose(SLASH_FEEL.holdMs)
      this.landedTops.set(job.spot.id, this.look.weedsCut(before, job.spot, farmer, player.facing))
    } else if (job.action === ACTION.mine) {
      audio.playInRow(SOUND.pickaxe)
      player.holdPose(ROCK_HIT_FEEL.holdMs)
      if (cut.felled) {
        audio.play(SOUND.rockBreaks)
        this.look.rockBursts(before, job.spot, farmer)
        this.burstingRocks.set(job.spot.id, this.parts.scene.time.now + ROCK_BREAK_FEEL.burstMs)
      } else {
        const image = this.wilds.imageOf(job.spot.id)
        if (image) this.look.rockHit(image, job.spot, farmer)
      }
    } else if (!cut.felled) {
      audio.playInRow(SOUND.chop)
      player.holdPose(WILD_HIT_FEEL.holdMs)
      const image = this.wilds.imageOf(job.spot.id)
      if (image) this.look.trunkHit(image, job.spot, farmer)
    } else if (isFallenTree(before)) {
      audio.playInRow(SOUND.chop)
      player.holdPose(WILD_HIT_FEEL.holdMs)
      const look = fallenTreeLookOf(before)!
      const lying = fallenFootOf(look, { u: job.spot.position.x, v: job.spot.position.y })
      this.look.trunkSplits(before, job.spot, vec2(lying.u, lying.v))
      const side = look.fall.u > 0 ? 1 : -1
      this.fallingTrees.set(job.spot.id, { landsAt: this.parts.scene.time.now + TRUNK_SPLIT_FEEL.ms, away: side })
    } else if (cut.standing !== null) {
      audio.playInRow(SOUND.chop)
      audio.play(SOUND.treeFalls)
      player.holdPose(WILD_HIT_FEEL.holdMs)
      const stump = this.wilds.imageOf(job.spot.id)
      if (stump) this.look.stopShiver(stump)
      const away = this.look.treeFalls(before, job.spot, farmer, shadow && shadows.tipping(shadow))
      this.fallingTrees.set(job.spot.id, { landsAt: this.parts.scene.time.now + TREE_TRUNK_LANDS_MS, away })
    } else {
      audio.play(SOUND.stumpPulled)
      this.look.stumpPulled(before, job.spot, farmer)
    }
    return cut.felled ? 'done' : 'again'
  }

  /**
   * A storm blew a big tree down while the farm is on screen (#305): it tips over at its root the way the trunk lies
   * (down-right on the screen for +u, down-left for +v) and lands with the camera's jolt: the wood cracks as it
   * starts to tip and the trunk thuds on the grass (#309).
   */
  private stormFelled(spot: WildSpot, image: Phaser.GameObjects.Image, standing: string, shadow?: ShadowStamp): void {
    const look = fallenTreeLookOf(this.wilds.stageNow(spot.id) ?? '')
    if (!look) return
    const root = fallenRootOf(look, { u: spot.position.x, v: spot.position.y })
    this.parts.audio.play(WEATHER_SOUND.treeCracks)
    const restoreShadow = this.wilds.withoutShadow(spot.id)
    const falling = shadow && this.parts.shadows.tipping(shadow)
    this.look.stormTreeFalls(standing, spot, vec2(root.u, root.v), image, falling, () => {
      this.parts.audio.play(WEATHER_SOUND.trunkLands)
      restoreShadow()
    })
  }

  /**
   * The tool is too weak for the piece (critic r1: show it): it bounces off with a clang, a spark and chips, the piece
   * shakes and the farmer holds the jarred pose.
   */
  private bounceOff(job: WildJob): void {
    const { audio, player } = this.parts
    audio.play(job.action === ACTION.mine ? SOUND.pickaxe : SOUND.chop)
    player.holdPose(TOO_WEAK_FEEL.holdMs)
    const image = this.wilds.imageOf(job.spot.id)
    if (!image) return
    if (job.action === ACTION.mine) this.look.rockHit(image, job.spot, player.position)
    else this.look.trunkHit(image, job.spot, player.position)
  }

  private refused(refusal: FarmRefusal, sheet?: WildSheet): void {
    if (refusal === FARM_REFUSAL.toolTooWeak && sheet?.tool) {
      this.parts.audio.play(SOUND.denied)
      this.parts.toast.show(needTierText(sheet.minTier), toolTierIcon(sheet.tool, sheet.minTier))
      return
    }
    this.parts.refused(refusal)
  }

  private onScreen(foot: Vec2): Vec2 {
    tileToWorld(foot.x, foot.y, this.screen)
    return this.parts.toScreen(this.screen)
  }
}
