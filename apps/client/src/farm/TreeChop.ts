import {
  fallenFootOf,
  fallenTreeLookOf,
  isBigTreeFrame,
  isFallenTree,
  isGrownFruitTree,
  MATERIAL_ID,
  tileToWorld,
  vec2,
  type CutResult,
  type Vec2,
  type WildDrop,
  type WildSpot,
} from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { WEATHER_SOUND } from '../constants/weather'
import {
  chopFeelOf,
  LAST_BLOW_FEEL,
  LOGS_TUMBLE_FEEL,
  LOW_WOOD_BITE,
  LYING_ROOT_PX,
  STUMP_PULL_FEEL,
  STUMP_STAGES,
  TREE_TRUNK_LANDS_MS,
  TRUNK_BITE,
  TRUNK_SPLIT_FEEL,
  WEAK_AXE_FEEL,
  WILD_TEXT,
} from '../constants/wilds'
import type { Player } from '../entities/Player'
import type { GameFeedback } from '../state/GameFeedback'
import type { Toast } from '../ui/kit/Toast'
import { treeLook } from '../world/pieceName'
import type { TippingShadow } from '../world/TippingShadow'
import { trunkSidesOf } from '../world/trunkSides'
import { TreeEffects, type Chopper, type LogHops, type TreeEffectsParts } from './TreeEffects'
import { trunkStands, type Stand } from './trunkStands'

/** What TreeChop needs from the map the trees stand on. */
export interface TreeChopParts extends TreeEffectsParts {
  audio: GameAudio
  feedback: GameFeedback
  toast: Toast
  /** This player's farmer. */
  player: Player
  /** A world point on the screen. */
  toScreen: (world: Vec2) => Vec2
}

/** Somebody at a trunk with an axe. */
export interface Blow extends Chopper {
  /** How loud it is here, 0..1. */
  loudness: number
}

/** Everything the axe has to do with, by the frame it struck. */
export type Felling = Pick<CutResult, 'stage' | 'standing'>

/** Every sound a felled tree, trunk or stump makes. */
export const CHOP_SOUNDS: readonly string[] = [
  SOUND.chop,
  SOUND.treeFalls,
  SOUND.stumpPulled,
  SOUND.logsLand,
  WEATHER_SOUND.treeCracks,
  WEATHER_SOUND.trunkLands,
]

/**
 * A blow of the axe as it is seen and heard, the same on the farm and on the Morro, for who strikes it and for who is
 * near (Lucas 2026-12-25): the bite, what the last one brings down, and the wood that comes out of it into the Bolsa.
 */
export class TreeChop {
  readonly look: TreeEffects
  /** What is coming down on screen: when it breaks into its wood (scene ms) and how that comes out of it. */
  private readonly comingDown = new Map<number, { breaksAt: number; hops: LogHops }>()

  constructor(private readonly parts: TreeChopParts) {
    this.look = new TreeEffects(parts)
  }

  /** This player's farmer striking now. */
  get ownBlow(): Blow {
    const { position, axeEdge } = this.parts.player
    return { foot: position, edge: axeEdge, isOwn: true, loudness: 1 }
  }

  /** Where this player's farmer can stand for his axe to end in the bark of what stands there. */
  standsFor(spot: WildSpot, stage: string | null): Stand[] {
    const { scene, player } = this.parts
    if (!stage) return []
    const isLying = isFallenTree(stage)
    // A storm's trunk is struck at its root, away from the middle of its picture.
    const sides = isLying
      ? { left: -LYING_ROOT_PX, right: LYING_ROOT_PX }
      : trunkSidesOf(scene.textures, treeLook(stage, spot.id))
    const bite = isLying || STUMP_STAGES.has(stage) ? LOW_WOOD_BITE : TRUNK_BITE
    return trunkStands(spot.position, sides, bite, (facing) => player.axeReach(facing))
  }

  /** The axe bites. Blows in a row climb a scale (this player's), and the last one falls under them all. */
  bite(spot: WildSpot, blow: Blow, isLast: boolean): void {
    const { audio, player } = this.parts
    if (isLast) this.play(SOUND.chop, blow, LAST_BLOW_FEEL.semitones)
    else if (blow.isOwn) audio.playInRow(SOUND.chop)
    else this.play(SOUND.chop, blow)
    if (blow.isOwn) player.holdPose(chopFeelOf(isLast).holdMs)
    this.look.bite(spot, blow, isLast)
  }

  /** The axe is too weak for the trunk: it bounces back off it with a dull knock. */
  glance(spot: WildSpot): void {
    const { scene, audio, player } = this.parts
    const { semitones, gain, bounceFromFrame, bounceToFrame, bounceMs, rattlePx, rattleEveryMs, rattles } =
      WEAK_AXE_FEEL
    audio.play(SOUND.chop, semitones, gain)
    player.bounceBack(bounceFromFrame, bounceToFrame, bounceMs)
    for (let beat = 0; beat < rattles * 2; beat++) {
      scene.time.delayedCall(bounceMs + beat * rattleEveryMs, () => player.setLift(beat % 2 === 0 ? rattlePx : 0))
    }
    this.look.glanced(spot, player.position)
  }

  /**
   * The last blow brings it down: a tree falls (with the shadow it cast), a storm's trunk breaks, a stump or a young
   * fruit tree is wrenched out. The piece's own image shows what stands now.
   */
  bringDown(spot: WildSpot, { stage, standing }: Felling, blow: Blow, shadowOf: () => TippingShadow | undefined): void {
    const { imageOf } = this.parts
    const image = imageOf(spot.id)
    if (image) this.look.stopShiver(image)
    // A grown fruit tree leaves nothing either, but it has a trunk to fall.
    if (standing === null && !isGrownFruitTree(stage)) {
      this.play(SOUND.stumpPulled, blow)
      this.willBreak(spot, STUMP_PULL_FEEL.ms, this.look.stumpPulled(stage, spot, blow))
      return
    }
    this.play(WEATHER_SOUND.treeCracks, blow)
    if (isFallenTree(stage)) {
      const lying = fallenFootOf(fallenTreeLookOf(stage)!, { u: spot.position.x, v: spot.position.y })
      const hops = this.look.trunkSplits(stage, spot, vec2(lying.u, lying.v), blow)
      this.willBreak(spot, TRUNK_SPLIT_FEEL.logsAfterMs, hops)
      return
    }
    this.play(SOUND.treeFalls, blow)
    this.willBreak(spot, TREE_TRUNK_LANDS_MS, this.look.treeFalls(stage, spot, blow, shadowOf()))
    // Its own crash is a small tree's: a big one lands with the thud of a storm's trunk under it.
    if (isBigTreeFrame(stage))
      this.parts.scene.time.delayedCall(TREE_TRUNK_LANDS_MS, () => this.play(WEATHER_SOUND.trunkLands, blow))
  }

  private willBreak(spot: WildSpot, afterMs: number, hops: LogHops): void {
    this.comingDown.set(spot.id, { breaksAt: this.parts.scene.time.now + afterMs, hops })
  }

  /**
   * What the server gave for it: once it is down (at once, if the answer came later) it breaks into one log per lenha,
   * and each log flies itself into the bag; anything else it had flies from where it stood.
   */
  breakUp(spot: WildSpot, drops: readonly WildDrop[]): void {
    const { scene, feedback, toast, toScreen } = this.parts
    const down = this.comingDown.get(spot.id)
    this.comingDown.delete(spot.id)
    scene.time.delayedCall(Math.max(0, (down?.breaksAt ?? 0) - scene.time.now), () => {
      for (const { itemId, qty } of drops) {
        if (itemId === MATERIAL_ID.lenha && down) {
          this.logsComeOut(down.hops(qty))
          continue
        }
        const at = toScreen(tileToWorld(spot.position.x, spot.position.y, vec2()))
        feedback.emit('harvested', { itemId, qty, screenX: at.x, screenY: at.y })
        if (itemId.startsWith('semente-')) toast.show(WILD_TEXT.seedFound, itemId)
      }
    })
  }

  /** Each log flies into the bag from where it lies; the thuds come as the first of them touch the grass. */
  private logsComeOut(hops: ReturnType<LogHops>): void {
    const { scene, audio, feedback, toScreen } = this.parts
    scene.time.delayedCall(LOGS_TUMBLE_FEEL.hopMs, () => audio.play(SOUND.logsLand))
    this.look.logsTumble(hops, (at) => {
      const screen = toScreen(at)
      feedback.emit('collected', { iconId: LOGS_TUMBLE_FEEL.iconId, screenX: screen.x, screenY: screen.y })
    })
  }

  private play(sound: string, { loudness }: Blow, semitones?: number): void {
    if (loudness > 0) this.parts.audio.play(sound, semitones, loudness)
  }
}
