import { treeForFrame } from '@ff2/shared'
import type { ShakenLook } from '../world/FallingLeaves'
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
  fallenRootOf,
  fallenTreeLookOf,
  isFruitTreeToFell,
  isTreeFrame,
  blowsLeft,
  wildSheetOf,
  type CommandOutcome,
  DEED,
  facingOfTileDelta,
  type DoneBy,
  type WildDeed,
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
import { DEED_LOOK } from '../constants/deeds'
import { WEATHER_SOUND } from '../constants/weather'
import { ACTION } from '../constants/interaction'
import {
  needTierText,
  toolTierIcon,
  TOO_WEAK_FEEL,
  ROCK_BREAK_FEEL,
  SLASH_FEEL,
  WEEDS_LANDS_MS,
  WILD_TEXT,
  type WildAction,
} from '../constants/wilds'
import type { ChoreClearing, ClearingQuote, ClearingRefusal } from '../chores/FarmerChores'
import { refuseThing } from '../chores/refuseThing'
import type { Player } from '../entities/Player'
import type { GameAudio } from '../audio/GameAudio'
import type { GameFeedback } from '../state/GameFeedback'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import type { ShadowStamp } from '../world/pieceShadow'
import { FarmWilds, type WildStagesView } from './FarmWilds'
import type { FarmSession } from './FarmSession'
import type { OthersDeeds } from './OthersDeeds'
import { PieceXp } from './PieceXp'
import { RockBlows } from './RockBlows'
import { TreeChop, type Blow } from './TreeChop'
import { WildEffects } from './WildEffects'
import { WildWork, type BlowResult, type WildJob } from './WildWork'
import type { WorkEffects } from './WorkEffects'

/** What the clearing work needs from the farm scene. */
export interface ClearingParts {
  /** The garden fence's footprints now (#139), which block the ground with the wild things. */
  fence: () => readonly GroundPolygon[]
  /** Whether the bridge is mended (#272), so its deck blocks nothing. */
  bridgeOpen: () => boolean
  secondLevel: () => number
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
  /** What everyone else on the farm does. */
  deeds?: OthersDeeds
  /** A world point on the screen. */
  toScreen: (world: Vec2) => Vec2
  /** Shakes a few leaves loose from a struck tree's crown. */
  shakeLeavesLoose: (tree: Phaser.GameObjects.Image, look?: ShakenLook) => void
  /** A tree starts to fall as this copy: a farmer behind it stays in sight. */
  falling: (tree: Phaser.GameObjects.Image) => void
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
  private readonly chop: TreeChop
  private readonly rockBlows: RockBlows
  private readonly screen = vec2()

  /** Where each cut clump's top landed (world px), until the server's answer shows what fell from it. */
  private readonly landedTops = new Map<number, Vec2>()
  /** Rocks bursting on screen: when the burst is over (scene ms), so the stones come out of it. */
  private readonly burstingRocks = new Map<number, number>()
  /** Where each struck piece stood, until the server answers: a grown rock is gone from the doc once broken. */
  private readonly struck = new Map<number, WildSpot>()
  /** Each struck piece's Nível XP, summed blow by blow until it falls (#404). */
  private readonly xp: PieceXp

  constructor(private readonly parts: ClearingParts) {
    const { session, map, pieceImages, shadows, player, scene, effects, roomView } = parts
    const source = roomView ? FarmWilds.fromRoom(roomView) : FarmWilds.fromDoc(session)
    const imageOf = (id: number) => this.wilds.imageOf(id)
    this.look = new WildEffects(scene, effects, parts.shakeLeavesLoose, imageOf)
    this.chop = new TreeChop({ ...parts, imageOf })
    this.rockBlows = new RockBlows(this.look, parts.audio, player)
    parts.deeds?.shows(DEED.chop, (deed, blow) => this.othersChop(deed, blow))
    parts.deeds?.shows(DEED.mine, (deed, blow) => this.othersMine(deed, blow))
    parts.deeds?.shows(DEED.cut, (deed, blow) => this.othersClear(deed, blow))
    parts.deeds?.shows(DEED.gather, (deed, blow) => this.othersClear(deed, blow))
    parts.deeds?.changes(DEED.plantTree, () => this.wilds.sync())
    this.xp = new PieceXp(parts.feedback)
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
      fruitPicked: (image) => this.chop.look.fruitPicked(image),
      fell: (spot, image, standing, shadow) => this.stormFelled(spot, image, standing, shadow),
      holds: (id) => parts.deeds?.holds(id) ?? false,
      fence: parts.fence,
      bridgeOpen: parts.bridgeOpen,
      bicaLevel: parts.bicaLevel,
      secondLevel: parts.secondLevel,
    })
    this.work = new WildWork(
      player,
      () => map.collision,
      (job) => this.land(job),
      {
        whoosh: (action) => {
          if (action === ACTION.cut) parts.audio.play(SOUND.scytheWhoosh)
        },
        gaveUp: () => parts.audio.play(SOUND.denied),
        standsFor: ({ spot, action }) =>
          action === ACTION.chop ? this.chop.standsFor(spot, this.wilds.stageNow(spot.id)) : [],
      },
    )
    session.on('refused', (_refusal, command) => this.blowRefused(command))
  }

  get isBusy(): boolean {
    return this.work.isBusy
  }

  get isSwinging(): boolean {
    return this.work.isSwinging
  }

  stageOf(pieceId: number): string | null {
    return this.wilds.stageNow(pieceId)
  }

  /** "Roçar" or "Cortar" on a piece: the farmer goes and clears it. False when he does not set off. */
  order(pieceId: number, action: WildAction): boolean {
    const placed = this.placedSpot(pieceId)
    if (!placed) return false
    // A storm's trunk is worked from its root (#305): its foot lies in the middle of the trunk.
    const { session } = this.parts
    const foot = wildWorkFootOf(session.store.doc, session.ground, session.wilds, pieceId, session.store.now())
    const spot = foot ? { ...placed, position: foot } : placed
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
    if (standing?.stage && treeForFrame(standing.stage) && !sheet)
      return { refusal: checkCut(farmContext({ doc: store.doc, ground, wilds, fieldOrigin }, now), pieceId), energy: 0 }
    if (!standing || !sheet) return { refusal: FARM_REFUSAL.nothingToCut, energy: 0 }
    const context = farmContext({ doc: store.doc, ground, wilds, fieldOrigin }, now)
    return {
      refusal: checkCut(context, pieceId, isFruitTreeToFell(standing.stage!)),
      energy: blowsLeft(store.doc, sheet, standing.hits) * sheet.energyPerHit,
    }
  }

  refuse(pieceId: number, refusal: ClearingRefusal): void {
    const spot = this.placedSpot(pieceId)
    if (!spot) return
    const needs = wildSheetOf(this.stageOf(pieceId) ?? '')
    refuseThing(this.parts, { image: this.wilds.imageOf(pieceId), foot: spot.position, needs }, refusal)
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
    const spot = this.struck.get(cut.pieceId) ?? this.placedSpot(cut.pieceId)
    this.xp.add(cut.pieceId, outcome.xpGain, cut.felled, () => spot && this.onScreen(spot.position))
    if (!cut.felled) return
    this.struck.delete(cut.pieceId)
    if (!spot) return
    const tool = wildSheetOf(cut.stage)?.tool
    if (tool === WILD_TOOL.picareta) {
      this.rockBreaks(spot, cut.drops)
      return
    }
    if (tool === WILD_TOOL.machado) {
      this.chop.breakUp(spot, cut.drops)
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

  /** Another player's axe bites: what it brought down goes down before them. */
  private othersChop({ pieceId, stage = '', standing = null, isLast }: WildDeed, blow: Blow): void {
    const spot = this.wilds.spotOnScreen(pieceId)
    if (!spot) return
    const { shadows } = this.parts
    const shadow = shadows.stampOf(spot.id)
    this.chop.bite(spot, blow, isLast)
    this.wilds.sync()
    if (isLast) this.chop.bringDown(spot, { stage, standing }, blow, () => shadow && shadows.tipping(shadow))
  }

  /** Another player's sickle goes through weeds, or they pick twigs up. */
  private othersClear({ action, pieceId, stage = '' }: WildDeed, { foot, loudness }: Blow): void {
    const spot = this.wilds.spotOnScreen(pieceId)
    if (!spot) return
    if (action === DEED.gather) {
      if (!treeForFrame(stage)) this.look.twigsPicked(stage, spot, foot)
    } else
      this.look.weedsCut(
        stage,
        spot,
        { foot, isOwn: false },
        facingOfTileDelta(spot.position.x - foot.x, spot.position.y - foot.y, 'down'),
      )
    if (loudness > 0) this.parts.audio.play(DEED_LOOK[action].sound!, undefined, loudness)
    this.wilds.sync()
  }

  /** Another player's pickaxe bites: the rock takes it, and a broken one's stones go to them. */
  private othersMine({ sessionId, pieceId, stage = '', isLast }: WildDeed & DoneBy, blow: Blow): void {
    const spot = this.wilds.spotOnScreen(pieceId)
    if (!spot) return
    this.wilds.sync()
    this.rockBlows.strike({ spot, frame: stage, image: this.wilds.imageOf(spot.id), isBroken: isLast }, blow)
    if (isLast)
      this.rockBlows.stonesGoTo(spot, blow, (at, scale) =>
        this.parts.deeds?.picksUp(sessionId, ROCK_BREAK_FEEL.iconId, at, scale),
      )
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
    // The axe on a fruit tree says so: a late "Catar" is the same command, and must never take the tree out.
    const fells = job.action === ACTION.chop && before !== null && !!treeForFrame(before)
    const outcome = session.run({ type: FARM_COMMAND.cut, pieceId: job.spot.id, ...(fells && { fells }) })
    if (outcome.refusal || !outcome.cut || before === null) {
      const sheet = before === null ? undefined : wildSheetOf(before)
      const isTooWeak = outcome.refusal === FARM_REFUSAL.toolTooWeak
      if (isTooWeak) this.bounceOff(job)
      this.refused(outcome.refusal ?? FARM_REFUSAL.nothingToCut, sheet)
      return isTooWeak && job.action === ACTION.chop ? 'glanced' : 'done'
    }
    const cut = outcome.cut
    if (cut.felled) this.struck.set(job.spot.id, job.spot)
    const blow = this.chop.ownBlow
    // The axe bites the tree that stood there, not the stump it leaves.
    if (job.action === ACTION.chop) this.chop.bite(job.spot, blow, cut.felled)
    this.wilds.sync()
    const sheet = wildSheetOf(before)
    const at = this.onScreen(job.spot.position)
    feedback.emit('worked', { energy: sheet?.energyPerHit ?? 0, screenX: at.x, screenY: at.y })
    const farmer = player.position
    if (job.action === ACTION.gather) {
      audio.playInRow(SOUND.harvest)
      if (!treeForFrame(before)) this.look.twigsPicked(before, job.spot, farmer)
    } else if (job.action === ACTION.cut) {
      audio.playInRow(SOUND.scythe)
      player.holdPose(SLASH_FEEL.holdMs)
      this.landedTops.set(
        job.spot.id,
        this.look.weedsCut(before, job.spot, { foot: farmer, isOwn: true }, player.facing),
      )
    } else if (job.action === ACTION.mine) {
      const image = this.wilds.imageOf(job.spot.id)
      this.rockBlows.strike({ spot: job.spot, frame: before, image, isBroken: cut.felled })
      if (cut.felled) this.burstingRocks.set(job.spot.id, this.parts.scene.time.now + ROCK_BREAK_FEEL.burstMs)
    } else if (cut.felled) {
      this.chop.bringDown(job.spot, { stage: before, standing: cut.standing }, blow, () => {
        return shadow && shadows.tipping(shadow)
      })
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
    this.chop.look.stormTreeFalls(standing, spot, vec2(root.u, root.v), image, falling, () => {
      this.parts.audio.play(WEATHER_SOUND.trunkLands)
      restoreShadow()
    })
  }

  /** The tool is too weak for the piece: the axe glances off a trunk; a pickaxe jars on the rock, with a spark and chips. */
  private bounceOff(job: WildJob): void {
    if (job.action !== ACTION.mine) {
      this.chop.glance(job.spot)
      return
    }
    const { audio, player } = this.parts
    audio.play(SOUND.pickaxe)
    player.holdPose(TOO_WEAK_FEEL.holdMs)
    const image = this.wilds.imageOf(job.spot.id)
    if (image) this.look.rockHit(image, job.spot, { foot: player.position, isOwn: true })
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
