import {
  addMineHit,
  checkMineHit,
  FARM_MSG,
  hasEnergy,
  hitsToBreak,
  MATERIAL_ID,
  MINE_ENERGY_PER_HIT,
  MINE_MSG,
  MINE_OPEN_LEVEL,
  MINE_REFUSAL,
  PASSAGE_ROCK,
  pickaxeForOre,
  spendEnergy,
  tileToWorld,
  vec2,
  WILD_TOOL,
  type CollisionGrid,
  type DocMessage,
  type MineHitAppliedReply,
  type MineHitRequest,
  type MinePassageHitAppliedReply,
  type MinePassageHitRequest,
  type MineRock,
  type RefusedMessage,
  type Vec2,
  type WildSpot,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { ACTION, BAG_FULL_SHAKE } from '../constants/interaction'
import {
  MINE_LABELS,
  MINE_PASSAGE_PIECE_ID,
  MINE_TEXT,
  ORE_HOP_FEEL,
  ORE_LABEL_TINT,
  PASSAGE_BREAK_FEEL,
  WEAK_PICKAXE_FEEL,
} from '../constants/mine'
import { needTierText, ROCK_BREAK_FEEL, ROCK_HIT_FEEL, toolTierIcon } from '../constants/wilds'
import type { Player } from '../entities/Player'
import { WildEffects } from '../farm/WildEffects'
import { WildWork, type BlowResult, type WildJob } from '../farm/WildWork'
import type { WorkEffects } from '../farm/WorkEffects'
import { XpTally } from '../farm/XpTally'
import { onRoomMessage } from '../net/onRoomMessage'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { FloatingLabels } from '../ui/kit/FloatingLabels'
import { shakeFeel } from '../ui/kit/feel'
import type { Toast } from '../ui/kit/Toast'
import { MineRockFeel } from './MineRockFeel'
import type { MinePassage } from './MinePassage'
import type { MineRocks } from './MineRocks'

/** What mining needs from the mine scene. */
export interface MiningParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  floor: number
  rocks: MineRocks
  /** The floor's passage rock (#183): everyone's blows together. */
  passage: MinePassage
  player: Player
  collision: CollisionGrid
  effects: WorkEffects
  audio: GameAudio
  feedback: GameFeedback
  labels: FloatingLabels
  toast: Toast
  /** A world point on the screen. */
  toScreen: (world: Vec2) => Vec2
}

/**
 * Mining a floor of A Lavra (#181): "Quebrar" on a rock sends the farmer beside it to swing the pickaxe (the farm's
 * WildWork), each blow landing on the cycle's impact frame as an intent the mine room decides (`mine-hit`). The blow
 * plays at once from the doc's own rule (energy and the blow mirrored, never the ore); the room's answer brings the doc,
 * and the ore of a broken rock hops out and flies into the Bolsa on its word, with the blows' XP.
 */
export class MineMining {
  private readonly work: WildWork
  private readonly look: WildEffects
  private readonly feel: MineRockFeel
  /** The last blow sent: the room answers in order and asks for the next after it. */
  private seq = 0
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
    this.feel = new MineRockFeel(scene, effects)
    this.passageXp = new XpTally(parts.feedback)
    this.work = new WildWork(
      player,
      collision,
      (job) => this.land(job),
      () => {},
      true,
      () => parts.audio.play(SOUND.denied),
    )
    onRoomMessage<MineHitAppliedReply>(room, MINE_MSG.hitApplied, (reply) => this.applied(reply))
    onRoomMessage<MinePassageHitAppliedReply>(room, MINE_MSG.passageHitApplied, (reply) => this.passageApplied(reply))
    onRoomMessage<RefusedMessage>(room, FARM_MSG.refused, (message) => this.refused(message))
  }

  get isBusy(): boolean {
    return this.work.isBusy
  }

  /** The room sent the doc (joining, reconnecting, a gap): blows go on after the last it took. */
  docArrived(message: DocMessage): void {
    this.seq = message.answeredSeq
    this.parts.rocks.sync(this.parts.store.doc, this.parts.store.now())
  }

  /** "Quebrar" on a rock: the farmer goes and breaks it, unless the Bolsa has no room for its ore. */
  order(rock: MineRock): void {
    const spot = this.parts.rocks.spotOf(rock.id)
    if (!spot) return
    const { store, player } = this.parts
    if (checkMineHit(store.doc, this.parts.floor, rock, rock, store.now()) === MINE_REFUSAL.bagFull) {
      this.bagFull(rock.id)
      return
    }
    if (!this.work.start({ spot, action: ACTION.mine, solid: false })) this.parts.audio.play(SOUND.denied)
    else player.face(spot.position.x, spot.position.y)
  }

  /** "Quebrar" on the floor's passage rock (#183): the farmer swings at it until it opens or they stop. */
  orderPassage(): void {
    const spot = this.parts.passage.rockSpot
    if (!spot) return
    if (!this.work.start({ spot, action: ACTION.mine, solid: false })) this.parts.audio.play(SOUND.denied)
    else this.parts.player.face(spot.position.x, spot.position.y)
  }

  stop(): void {
    this.work.clear()
    this.flushPassageXp()
  }

  /** The passage rock broke: a farmer swinging at it stops (one breaking another rock goes on). */
  passageOpened(): void {
    if (this.work.current?.spot.id === MINE_PASSAGE_PIECE_ID) this.work.clear()
    this.flushPassageXpAfterBreak()
  }

  update(deltaMs: number, paused = false): void {
    this.work.update(deltaMs, paused)
  }

  /** A blow lands on the cycle's impact frame: checked by the shared rule, sent, then shown. */
  private land(job: WildJob): BlowResult {
    if (job.spot.id === MINE_PASSAGE_PIECE_ID) return this.landOnPassage()
    const { store, rocks, floor, player, audio, room, feedback } = this.parts
    const rockId = this.rockIdOf(job.spot)
    const rock = rocks.rockOf(rockId)
    if (!rock) return 'done'
    const now = store.now()
    const doc = store.doc
    const refusal = checkMineHit(doc, floor, rock, player.position, now)
    if (refusal) {
      this.refuse(refusal, rock, job.spot)
      return 'done'
    }
    this.seq += 1
    room.send(MINE_MSG.hit, { seq: this.seq, rockId } satisfies MineHitRequest)
    // The doc mirrors the blow (energy, the blow counted) until the answer brings the server's doc.
    spendEnergy(doc.energy, MINE_ENERGY_PER_HIT, now)
    const hits = addMineHit(doc.mine, floor, rockId, now)
    const broken = hits >= hitsToBreak(rock.ore)
    store.changed()
    rocks.sync(doc, now)
    const at = this.onScreen(job.spot.position)
    feedback.emit('worked', { energy: MINE_ENERGY_PER_HIT, screenX: at.x, screenY: at.y })
    audio.playInRow(SOUND.pickaxe)
    player.holdPose(ROCK_HIT_FEEL.holdMs)
    const farmer = player.position
    if (broken) {
      audio.play(SOUND.rockBreaks)
      this.look.rockBursts(job.spot.frame, job.spot, farmer)
      this.bursting.set(rockId, this.parts.scene.time.now + ROCK_BREAK_FEEL.burstMs)
      return 'done'
    }
    const image = rocks.imageOf(rockId)
    if (image) this.look.rockHit(image, job.spot, farmer)
    return 'again'
  }

  /**
   * A blow on the passage rock (#183): sent on the same sequence as the rocks', its energy mirrored at once; the rock
   * takes the blow like any other. The room counts everyone's blows; the farmer keeps swinging until the stair opens
   * (the passage then stops the work) or a refusal says why not.
   */
  private landOnPassage(): BlowResult {
    const { store, passage, player, audio, room, feedback, toast } = this.parts
    const spot = passage.rockSpot
    if (!spot) return 'done'
    const now = store.now()
    const doc = store.doc
    if (doc.progress.level < MINE_OPEN_LEVEL) {
      audio.play(SOUND.denied)
      toast.show(MINE_TEXT.locked(MINE_OPEN_LEVEL), toolTierIcon(WILD_TOOL.picareta, 0))
      return 'done'
    }
    if (!hasEnergy(doc.energy, PASSAGE_ROCK.energyPerHit, now)) {
      feedback.emit('noEnergy', {})
      return 'done'
    }
    this.seq += 1
    room.send(MINE_MSG.passageHit, { seq: this.seq } satisfies MinePassageHitRequest)
    spendEnergy(doc.energy, PASSAGE_ROCK.energyPerHit, now)
    store.changed()
    const at = this.onScreen(spot.position)
    feedback.emit('worked', { energy: PASSAGE_ROCK.energyPerHit, screenX: at.x, screenY: at.y })
    audio.playInRow(SOUND.pickaxe)
    player.holdPose(ROCK_HIT_FEEL.holdMs)
    const image = passage.rockImage
    if (image) this.look.rockHit(image, spot, player.position)
    return 'again'
  }

  /** The room ran a passage blow: its doc is the truth; the XP rises once the rock opens or the farmer stops. */
  private passageApplied(reply: MinePassageHitAppliedReply): void {
    const { store } = this.parts
    Object.assign(store.doc, reply.doc)
    store.changed()
    const { result } = reply
    const levelledUp = this.passageXp.add({
      xp: result.xp,
      levelsGained: result.levelsGained,
      level: reply.doc.progress.level,
    })
    if (result.opened) this.flushPassageXpAfterBreak()
    else if (levelledUp || !this.work.isBusy) this.flushPassageXp()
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
    Object.assign(store.doc, reply.doc)
    store.changed()
    rocks.sync(store.doc, store.now())
    const { result } = reply
    const rock = rocks.rockOf(result.rockId)
    const spot = rocks.spotOf(result.rockId)
    this.tallyXp(result.rockId, result.broken, { xp: result.xp, levelsGained: result.levelsGained }, reply, spot)
    if (!result.broken || !rock || !spot) return
    const burstEnds = this.bursting.get(rock.id) ?? 0
    this.bursting.delete(rock.id)
    this.parts.scene.time.delayedCall(Math.max(0, burstEnds - this.parts.scene.time.now), () => {
      for (const drop of result.drops) this.dropOut(drop.itemId, drop.qty, spot)
    })
  }

  /** What a broken rock gave: stones tumble out as on the farm; an ore lump hops out with "+2 cobre". */
  private dropOut(itemId: string, qty: number, spot: WildSpot): void {
    const { feedback, toScreen, player, labels } = this.parts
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
      labels.rise(`+${qty}`, this.rockTop(spot), itemId, undefined, ORE_LABEL_TINT[itemId])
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

  /** The room refused a blow: its doc is the truth again, the farmer stops, and the player is told why. */
  private refused(message: RefusedMessage): void {
    const { store, rocks } = this.parts
    Object.assign(store.doc, message.doc)
    store.changed()
    rocks.sync(store.doc, store.now())
    this.work.clear()
    if (message.refusal === MINE_REFUSAL.noEnergy) this.parts.feedback.emit('noEnergy', {})
  }

  /** Why the blow cannot land, shown on the rock: the tool bounces off, the bar is empty, the Bolsa is full. */
  private refuse(refusal: string, rock: MineRock, spot: WildSpot): void {
    const { audio, toast, feedback } = this.parts
    if (refusal === MINE_REFUSAL.toolTooWeak) this.glancedOff(rock, spot)
    else if (refusal === MINE_REFUSAL.noEnergy) feedback.emit('noEnergy', {})
    else if (refusal === MINE_REFUSAL.bagFull) this.bagFull(rock.id)
    else if (refusal === MINE_REFUSAL.locked) {
      audio.play(SOUND.denied)
      toast.show(MINE_TEXT.locked(MINE_OPEN_LEVEL), toolTierIcon(WILD_TOOL.picareta, 0))
    }
  }

  /**
   * The pickaxe is too weak for the rock (#182): it clangs and bounces back, the rock jolts, no energy is spent, and the
   * paper over the rock says which pickaxe it asks for, as the trees do ("Precisa de bronze").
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

  /** A full Bolsa: the rock shakes and the paper over it says why (#410). */
  private bagFull(rockId: number): void {
    const image = this.parts.rocks.imageOf(rockId)
    const spot = this.parts.rocks.spotOf(rockId)
    if (!spot) return
    if (image) shakeFeel(this.parts.scene, [image], BAG_FULL_SHAKE)
    const at = image
      ? this.parts.toScreen({ x: image.x, y: image.y - image.displayHeight * image.originY })
      : this.onScreen(spot.position)
    this.parts.feedback.emit('bagFull', { screenX: at.x, screenY: at.y })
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
