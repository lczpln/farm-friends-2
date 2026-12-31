import {
  checkMineHit,
  DEED,
  type DoneBy,
  type WildDeed,
  itemOfOre,
  MINE_ORE,
  FARM_MSG,
  hasEnergy,
  isMineRockBroken,
  MATERIAL_ID,
  MINE_ENERGY_PER_HIT,
  MINE_MSG,
  MINE_OPEN_LEVEL,
  MINE_REFUSAL,
  mineHitsLeft,
  PASSAGE_ROCK,
  pickaxeForOre,
  spendEnergy,
  strikeMineRock,
  tileToWorld,
  vec2,
  WILD_TOOL,
  type CollisionGrid,
  type DocMessage,
  type MineHitAppliedReply,
  type MineHitRequest,
  type MinePassageHitAppliedReply,
  type MinePassageHitRequest,
  type MineRefusal,
  type MineRock,
  type RefusedMessage,
  type Vec2,
  type WildSpot,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { ChoreClearing, ClearingQuote, ClearingRefusal } from '../chores/FarmerChores'
import { refuseThing } from '../chores/refuseThing'
import { SOUND } from '../constants/audio'
import { ACTION } from '../constants/interaction'
import {
  MINE_LABELS,
  MINE_PASSAGE_FRAME,
  MINE_PASSAGE_PIECE_ID,
  MINE_TEXT,
  ORE_HOP_FEEL,
  ORE_LABEL_TINT,
  PASSAGE_BREAK_FEEL,
  WEAK_PICKAXE_FEEL,
} from '../constants/mine'
import { needTierText, OTHERS_LOOT_FEEL, ROCK_BREAK_FEEL, toolTierIcon } from '../constants/wilds'
import type { Player } from '../entities/Player'
import type { OthersDeeds } from '../farm/OthersDeeds'
import { RockBlows } from '../farm/RockBlows'
import type { Blow } from '../farm/TreeChop'
import { WildEffects } from '../farm/WildEffects'
import { WildWork, type BlowResult, type WildJob } from '../farm/WildWork'
import type { WorkEffects } from '../farm/WorkEffects'
import { XpTally } from '../farm/XpTally'
import type { Box } from '../names/nameBox'
import { onRoomMessage } from '../net/onRoomMessage'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { FloatingLabels } from '../ui/kit/FloatingLabels'
import type { Toast } from '../ui/kit/Toast'
import { clearOfTargets } from '../ui/kit/touchPoint'
import { MineRockFeel } from './MineRockFeel'
import type { MinePassage } from './MinePassage'
import type { MineRocks } from './MineRocks'

/** Why a blow cannot land that is worth telling (a rock gone, or out of reach, only ends the work). */
const REFUSALS_TOLD: ReadonlySet<MineRefusal> = new Set([
  MINE_REFUSAL.noEnergy,
  MINE_REFUSAL.bagFull,
  MINE_REFUSAL.locked,
])

/** What mining needs from the mine scene. */
export interface MiningParts {
  rockBroken: (at: Vec2) => void
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  floor: number
  rocks: MineRocks
  /** The floor's passage rock (#183): everyone's blows together. */
  passage: MinePassage
  /** What everyone else on the floor does. */
  deeds: OthersDeeds
  player: Player
  collision: CollisionGrid
  effects: WorkEffects
  audio: GameAudio
  feedback: GameFeedback
  labels: FloatingLabels
  toast: Toast
  /** A world point on the screen. */
  toScreen: (world: Vec2) => Vec2
  /** What hangs on the screen for a finger: what rises from a rock starts clear of it. */
  targets: () => readonly Box[]
}

/**
 * Mining a floor of A Lavra (#181): "Quebrar" on a rock sends the farmer beside it to swing the pickaxe (the farm's
 * WildWork), each blow landing on the cycle's impact frame as an intent the mine room decides (`mine-hit`). The blow
 * plays at once from the doc's own rule (energy and the blow mirrored, never the ore); the room's answer brings the doc,
 * and the ore of a broken rock hops out and flies into the Bolsa on its word, with the blows' XP.
 */
export class MineMining implements ChoreClearing {
  private readonly work: WildWork
  private readonly look: WildEffects
  private readonly rockBlows: RockBlows
  private readonly feel: MineRockFeel
  /** The last blow sent: the room answers in order and asks for the next after it. */
  private seq = 0
  /** The rock (its piece) each blow not answered yet fell on, by the blow's number. */
  private readonly unanswered = new Map<number, number>()
  /** Each struck rock's Nível XP, summed blow by blow until it breaks (#404). */
  private readonly xp = new Map<number, XpTally>()
  /** The passage rock's Nível XP, summed until it breaks or the farmer stops swinging at it (#183). */
  private readonly passageXp: XpTally
  /** Rocks bursting on screen: when the burst is over (scene ms), so the ore comes out of it. */
  private readonly bursting = new Map<number, number>()
  private readonly screen = vec2()

  constructor(private readonly parts: MiningParts) {
    const { scene, player, collision, effects, room } = parts
    this.look = new WildEffects(scene, effects, () => {})
    this.rockBlows = new RockBlows(this.look, parts.audio, player)
    this.feel = new MineRockFeel(scene, effects)
    parts.deeds.shows(DEED.mine, (deed, blow) => this.othersMine(deed, blow))
    this.passageXp = new XpTally(parts.feedback)
    this.work = new WildWork(
      player,
      () => collision,
      (job) => this.land(job),
      {
        standBeside: true,
        gaveUp: () => parts.audio.play(SOUND.denied),
      },
    )
    onRoomMessage<MineHitAppliedReply>(room, MINE_MSG.hitApplied, (reply) => this.applied(reply))
    onRoomMessage<MinePassageHitAppliedReply>(room, MINE_MSG.passageHitApplied, (reply) => this.passageApplied(reply))
    onRoomMessage<RefusedMessage>(room, FARM_MSG.refused, (message) => this.refused(message))
  }

  get isBusy(): boolean {
    return this.work.isBusy
  }

  get isSwinging(): boolean {
    return this.work.isSwinging
  }

  /** The room sent the doc (joining, reconnecting, a gap): blows go on after the last it took. */
  docArrived(message: DocMessage): void {
    this.seq = message.answeredSeq
    this.unanswered.clear()
    this.parts.rocks.sync(this.parts.store.doc, this.parts.store.now())
  }

  /**
   * Another player's pickaxe bites. The passage rock is everyone's. A rock of the day is each player's own, and this
   * player's stands as it was, so it never bursts here: the last blow knocks the ore out of it (critic).
   */
  private othersMine({ sessionId, pieceId, at, isLast }: WildDeed & DoneBy, blow: Blow): void {
    const { rocks, passage, deeds } = this.parts
    if (pieceId === PASSAGE_ROCK.deedId) {
      const spot = { id: MINE_PASSAGE_PIECE_ID, frame: MINE_PASSAGE_FRAME, position: at, u: at.x, v: at.y }
      this.rockBlows.strike({ spot, frame: spot.frame, image: passage.rockImage, isBroken: false }, blow)
      return
    }
    const rock = rocks.rockOf(pieceId)
    const spot = rocks.spotOf(pieceId)
    if (!rock || !spot) return
    this.rockBlows.strike({ spot, frame: spot.frame, image: rocks.imageOf(pieceId), isBroken: false }, blow)
    if (!isLast) return
    const itemId = itemOfOre(rock.ore)
    const taken = (from: Vec2, scale: number) => deeds.picksUp(sessionId, itemId, from, scale)
    if (rock.ore === MINE_ORE.stone)
      this.look.rockStones(spot, blow.foot, OTHERS_LOOT_FEEL.stones, (from) => taken(from, ROCK_BREAK_FEEL.stoneScale))
    else this.feel.oreHops(itemId, spot, blow.foot, taken)
  }

  /** The next day's rocks wear the same numbers: where one stands tells them apart. */
  stageOf(pieceId: number): string | null {
    const spot = this.standing(pieceId)
    return spot ? `${spot.frame} ${spot.position.x},${spot.position.y}` : null
  }

  /** "Quebrar" on a rock, or on the floor's passage rock (#183): the farmer goes and swings at it until it breaks. */
  order(pieceId: number): boolean {
    const { player, audio } = this.parts
    const spot = this.standing(pieceId)
    if (!spot) return false
    const setsOff = this.work.start({ spot, action: ACTION.mine, solid: false })
    if (setsOff) player.face(spot.position.x, spot.position.y)
    else audio.play(SOUND.denied)
    return setsOff
  }

  stop(): void {
    this.work.clear()
    this.flushPassageXp()
  }

  quote(pieceId: number): ClearingQuote {
    const { store, rocks, passage, floor } = this.parts
    if (pieceId === MINE_PASSAGE_PIECE_ID) {
      const energy = passage.hitsLeft * PASSAGE_ROCK.energyPerHit
      return { refusal: this.passageRefusal, energy, isShared: true }
    }
    const rock = rocks.rockOfPiece(pieceId)
    if (!rock) return { refusal: MINE_REFUSAL.noRock, energy: 0 }
    const now = store.now()
    const hitsLeft = mineHitsLeft(store.doc, floor, rock, now)
    return { refusal: checkMineHit(store.doc, floor, rock, rock, now), energy: hitsLeft * MINE_ENERGY_PER_HIT }
  }

  refuse(pieceId: number, refusal: ClearingRefusal): void {
    const { rocks, passage, toast } = this.parts
    const spot = this.standing(pieceId)
    if (!spot) return
    const rock = rocks.rockOfPiece(pieceId)
    const image = rock ? rocks.imageOf(rock.id) : passage.rockImage
    const needs = rock && { tool: WILD_TOOL.picareta, minTier: pickaxeForOre(rock.ore).tier }
    if (refusal === MINE_REFUSAL.locked)
      toast.show(MINE_TEXT.locked(MINE_OPEN_LEVEL), toolTierIcon(WILD_TOOL.picareta, 0))
    refuseThing(this.parts, { image, foot: spot.position, needs }, refusal)
  }

  /** The passage rock broke: a farmer swinging at it stops (one breaking another rock goes on). */
  passageOpened(): void {
    if (this.isOnPassage) this.work.pieceDown()
    this.flushPassageXpAfterBreak()
  }

  /** Where a rock stands, the passage's too; undefined once it is broken or gone. */
  private standing(pieceId: number): WildSpot | undefined {
    const { store, rocks, passage, floor } = this.parts
    if (pieceId === MINE_PASSAGE_PIECE_ID) return passage.rockSpot ?? undefined
    const rock = rocks.rockOfPiece(pieceId)
    return rock && !isMineRockBroken(store.doc, floor, rock, store.now()) ? rocks.spotOf(rock.id) : undefined
  }

  /** On his way to the passage rock, or swinging at it. */
  private get isOnPassage(): boolean {
    return this.work.current?.spot.id === MINE_PASSAGE_PIECE_ID
  }

  /** Why he cannot strike the passage rock now: any pickaxe breaks it, and it gives nothing to carry. */
  private get passageRefusal(): MineRefusal | null {
    const { doc } = this.parts.store
    if (doc.progress.level < MINE_OPEN_LEVEL) return MINE_REFUSAL.locked
    return hasEnergy(doc.energy, PASSAGE_ROCK.energyPerHit, this.parts.store.now()) ? null : MINE_REFUSAL.noEnergy
  }

  /** The number of the blow about to be sent. */
  private nextBlowOn(pieceId: number): number {
    this.unanswered.set(++this.seq, pieceId)
    return this.seq
  }

  update(deltaMs: number, paused = false): void {
    this.work.update(deltaMs, paused)
  }

  /** A blow lands on the cycle's impact frame: checked by the shared rule, sent, then shown. */
  private land(job: WildJob): BlowResult {
    if (job.spot.id === MINE_PASSAGE_PIECE_ID) return this.landOnPassage()
    const { store, rocks, floor, player, room, feedback } = this.parts
    const rockId = this.rockIdOf(job.spot)
    const rock = rocks.rockOf(rockId)
    if (!rock) return 'done'
    const now = store.now()
    const doc = store.doc
    const refusal = checkMineHit(doc, floor, rock, player.position, now)
    if (refusal) {
      this.blowRefused(refusal, rock, job.spot)
      return 'done'
    }
    room.send(MINE_MSG.hit, { seq: this.nextBlowOn(job.spot.id), rockId } satisfies MineHitRequest)
    // The doc mirrors the blow (energy, the blow counted) until the answer brings the server's doc.
    spendEnergy(doc.energy, MINE_ENERGY_PER_HIT, now)
    const broken = strikeMineRock(doc, floor, rock, now) === 0
    store.changed()
    rocks.sync(doc, now)
    const at = this.onScreen(job.spot.position)
    feedback.emit('worked', { energy: MINE_ENERGY_PER_HIT, screenX: at.x, screenY: at.y })
    const { spot } = job
    this.rockBlows.strike({ spot, frame: spot.frame, image: rocks.imageOf(rockId), isBroken: broken })
    if (broken) {
      this.bursting.set(rockId, this.parts.scene.time.now + ROCK_BREAK_FEEL.burstMs)
      return 'done'
    }
    return 'again'
  }

  /**
   * A blow on the passage rock (#183): sent on the same sequence as the rocks', its energy mirrored at once; the rock
   * takes the blow like any other. The room counts everyone's blows; the farmer keeps swinging until the stair opens
   * (the passage then stops the work) or a refusal says why not.
   */
  private landOnPassage(): BlowResult {
    const { store, passage, room, feedback } = this.parts
    const spot = passage.rockSpot
    if (!spot) return 'done'
    const refusal = this.passageRefusal
    if (refusal) {
      this.refuse(MINE_PASSAGE_PIECE_ID, refusal)
      // It stays for the others: what his blows earned shows now.
      this.flushPassageXp()
      return 'done'
    }
    room.send(MINE_MSG.passageHit, { seq: this.nextBlowOn(MINE_PASSAGE_PIECE_ID) } satisfies MinePassageHitRequest)
    spendEnergy(store.doc.energy, PASSAGE_ROCK.energyPerHit, store.now())
    store.changed()
    const at = this.onScreen(spot.position)
    feedback.emit('worked', { energy: PASSAGE_ROCK.energyPerHit, screenX: at.x, screenY: at.y })
    this.rockBlows.strike({ spot, frame: spot.frame, image: passage.rockImage, isBroken: false })
    return 'again'
  }

  /** The room ran a passage blow: its doc is the truth; the XP rises once the rock opens or the farmer leaves it. */
  private passageApplied(reply: MinePassageHitAppliedReply): void {
    const { store } = this.parts
    this.unanswered.delete(reply.seq)
    Object.assign(store.doc, reply.doc)
    store.changed()
    const { result } = reply
    const levelledUp = this.passageXp.add({
      xp: result.xp,
      levelsGained: result.levelsGained,
      level: reply.doc.progress.level,
    })
    if (result.opened) this.flushPassageXpAfterBreak()
    else if (levelledUp || !this.isOnPassage) this.flushPassageXp()
  }

  /** The blows' XP rises once the break has played and its bar has gone (whichever of reply and break comes first). */
  private flushPassageXpAfterBreak(): void {
    this.parts.scene.time.delayedCall(PASSAGE_BREAK_FEEL.xpAfterMs, () => this.flushPassageXp())
  }

  /** The passage blows' XP rises over the rock (or the stair), and the tally starts over. */
  private flushPassageXp(): void {
    const { passage } = this.parts
    const image = passage.rockImage
    const spot = passage.rockSpot ?? passage.stairSpot
    if (!spot) {
      this.passageXp.clear()
      return
    }
    const top = image
      ? this.parts.toScreen({ x: image.x, y: image.y - image.displayHeight * image.originY })
      : this.onScreen(spot.position)
    this.passageXp.flush({ x: top.x, y: top.y - MINE_LABELS.xpAbove })
  }

  private rockIdOf(spot: WildSpot): number {
    return this.parts.rocks.rockOfPiece(spot.id)?.id ?? -1
  }

  /** The room ran a blow: its doc is the truth; a broken rock's ore comes out of the gravel. */
  private applied(reply: MineHitAppliedReply): void {
    const { store, rocks } = this.parts
    this.unanswered.delete(reply.seq)
    Object.assign(store.doc, reply.doc)
    store.changed()
    rocks.sync(store.doc, store.now())
    const { result } = reply
    const rock = rocks.rockOf(result.rockId)
    const spot = rocks.spotOf(result.rockId)
    this.tallyXp(result.rockId, result.broken, { xp: result.xp, levelsGained: result.levelsGained }, reply, spot)
    if (!result.broken || !rock || !spot) return
    this.parts.rockBroken(spot.position)
    const burstEnds = this.bursting.get(rock.id) ?? 0
    this.bursting.delete(rock.id)
    this.parts.scene.time.delayedCall(Math.max(0, burstEnds - this.parts.scene.time.now), () => {
      for (const drop of result.drops) this.dropOut(drop.itemId, drop.qty, spot)
    })
  }

  /** What a broken rock gave: stones tumble out as on the farm; an ore lump hops out with "+2 cobre". */
  private dropOut(itemId: string, qty: number, spot: WildSpot): void {
    const { feedback, toScreen, player, labels, targets } = this.parts
    if (itemId === MATERIAL_ID.pedra) {
      this.look.rockStones(spot, player.position, qty, (at) => {
        const screen = toScreen(at)
        feedback.emit('collected', {
          iconId: ROCK_BREAK_FEEL.iconId,
          screenX: screen.x,
          screenY: screen.y,
          fromScale: ROCK_BREAK_FEEL.stoneScale,
        })
      })
      return
    }
    this.feel.oreHops(itemId, spot, player.position, (at, scale) => {
      const screen = toScreen(at)
      // The ore's icon and "+N" in the metal's colour rise over the rock's top, never over the farmer (critic r1).
      const top = clearOfTargets(this.rockTop(spot), targets())
      labels.rise(`+${qty}`, top, itemId, undefined, ORE_LABEL_TINT[itemId])
      feedback.emit('collected', {
        iconId: itemId,
        screenX: screen.x,
        screenY: screen.y,
        fromScale: scale,
        trail: true,
      })
    })
  }

  /** A blow's Nível XP adds up on its rock; it rises from the rock when it breaks, or at once on a new Nível. */
  private tallyXp(
    rockId: number,
    broken: boolean,
    gain: { xp: number; levelsGained: number },
    reply: MineHitAppliedReply,
    spot: WildSpot | undefined,
  ): void {
    let tally = this.xp.get(rockId)
    if (!tally) {
      tally = new XpTally(this.parts.feedback)
      this.xp.set(rockId, tally)
    }
    const levelledUp = tally.add({ ...gain, level: reply.doc.progress.level })
    if (!broken && !levelledUp) return
    if (broken) this.xp.delete(rockId)
    if (!spot) {
      tally.clear()
      return
    }
    if (!broken) {
      tally.flush(this.onScreen(spot.position))
      return
    }
    // A broken rock: the XP rises last, after the ore's label, and higher (critic r1: the labels never pile up).
    const { scene } = this.parts
    const oreLandsMs = Math.max(0, (this.bursting.get(rockId) ?? 0) - scene.time.now) + ORE_HOP_FEEL.hopMs
    scene.time.delayedCall(oreLandsMs + MINE_LABELS.xpAfterMs, () => {
      const top = this.rockTop(spot)
      tally.flush({ x: top.x, y: top.y - MINE_LABELS.xpAbove })
    })
  }

  /** The room refused a blow: its doc is the truth again, the farmer leaves that rock, and the player is told why. */
  private refused(message: RefusedMessage): void {
    const { store, rocks, feedback } = this.parts
    const struck = this.unanswered.get(message.seq)
    this.unanswered.delete(message.seq)
    Object.assign(store.doc, message.doc)
    store.changed()
    rocks.sync(store.doc, store.now())
    // He may be at the next rock by now.
    if (struck === this.work.current?.spot.id) this.work.clear()
    if (message.refusal === MINE_REFUSAL.noEnergy) feedback.emit('noEnergy', {})
  }

  /** Why a blow cannot land, shown on the rock: the tool bounces off, the bar is empty, the Bolsa is full. */
  private blowRefused(refusal: MineRefusal, rock: MineRock, spot: WildSpot): void {
    if (refusal === MINE_REFUSAL.toolTooWeak) this.glancedOff(rock, spot)
    else if (REFUSALS_TOLD.has(refusal)) this.refuse(spot.id, refusal)
  }

  /**
   * The pickaxe is too weak for the rock (#182): it clangs and bounces back, the rock jolts, no energy is spent, and the
   * paper over the rock says which pickaxe it asks for, as the trees do ("Precisa de cobre").
   */
  private glancedOff(rock: MineRock, spot: WildSpot): void {
    const { audio, player, rocks, feedback } = this.parts
    const feel = WEAK_PICKAXE_FEEL
    audio.play(SOUND.pickaxe)
    player.bounceBack(feel.bounceFromFrame, feel.bounceToFrame, feel.bounceMs)
    const image = rocks.imageOf(rock.id)
    if (image) this.feel.glanced(image, spot, player.position)
    const needed = pickaxeForOre(rock.ore)
    const at = this.rockTop(spot)
    feedback.emit('toolMissing', {
      text: needTierText(needed.tier),
      iconId: toolTierIcon(WILD_TOOL.picareta, needed.tier),
      screenX: at.x,
      screenY: at.y,
      holdMs: feel.noteHoldMs,
    })
  }

  /** Over the top of a rock on the screen (its image stays sized while hidden as gravel). */
  private rockTop(spot: WildSpot): Vec2 {
    const image = this.parts.rocks.imageOf(this.rockIdOf(spot))
    if (!image) return this.onScreen(spot.position)
    return this.parts.toScreen({ x: image.x, y: image.y - image.displayHeight * image.originY })
  }

  private onScreen(foot: Vec2): Vec2 {
    tileToWorld(foot.x, foot.y, this.screen)
    return this.parts.toScreen(this.screen)
  }
}
