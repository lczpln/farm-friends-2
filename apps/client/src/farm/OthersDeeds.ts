import { FARM_MSG, vec2, type Deed, type DeedAction, type DeedNotice, type Vec2 } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { loudnessAt } from '../audio/earshot'
import type { GameAudio } from '../audio/GameAudio'
import { DEED_LOOK } from '../constants/deeds'
import { ICONS_KEY } from '../constants/entry'
import { CHARACTER_CYCLE } from '../constants/character'
import { OTHERS_LOOT_FEEL } from '../constants/wilds'
import { onRoomMessage } from '../net/onRoomMessage'
import type { RemoteFigure } from '../net/RemoteFarmers'
import { iconFrame } from '../ui/icons'
import { depthOfFoot } from '../world/depth'
import type { Blow } from './TreeChop'
import { WorkEffects } from './WorkEffects'

/** What a map shows of its own as somebody's tool bites. */
type Lands<Seen extends Deed = Deed> = (deed: Seen, blow: Blow) => void

/** What every map must give to show what the others do. */
export interface DeedsParts {
  audio: () => GameAudio
  /** Where this player stands (tiles). */
  ear: () => Vec2
  /** Whether the map is on screen; always, unless said. */
  isWatching?: () => boolean
}

/**
 * What the other players do, on every map (Lucas 2026-12-26: they stood still while the tree fell). The room tells of a
 * deed as it takes it, so their swing starts then and what it did shows as the drawn tool gets there: until then the
 * thing stands as it was (`holds`). A map says with `shows` what a deed does to its things; without that the swing, its
 * sound and its chips show all the same.
 */
export class OthersDeeds {
  /** The swings on their way to each thing. */
  private readonly swings = new Map<number, Set<Phaser.Time.TimerEvent>>()
  private readonly shown = new Map<DeedAction, Lands<DeedNotice>>()
  private readonly effects: WorkEffects

  constructor(
    private readonly scene: Phaser.Scene,
    room: Room,
    private readonly figureOf: (sessionId: string) => RemoteFigure | undefined,
    private readonly parts: DeedsParts,
  ) {
    this.effects = new WorkEffects(scene)
    const stop = onRoomMessage<DeedNotice>(room, FARM_MSG.deed, (deed) => {
      if (parts.isWatching?.() ?? true) this.play(deed.sessionId, deed, this.shown.get(deed.action))
    })
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
  }

  /** What an action does to the things of this map. */
  shows(action: DeedAction, lands: Lands<DeedNotice>): void {
    this.shown.set(action, lands)
  }

  /** Whether a thing still has to look as it was before the blow on its way. */
  holds(pieceId: number): boolean {
    return this.swings.has(pieceId)
  }

  /** The player on this seat does it: they swing, and `lands` runs as the tool bites. */
  play<Seen extends Deed>(sessionId: string | undefined, deed: Seen, lands: Lands<Seen> = this.landsPlainly): void {
    const figure = sessionId === undefined ? undefined : this.figureOf(sessionId)
    const { swing, holdMs } = DEED_LOOK[deed.action]
    const { pieceId, at, isLast } = deed
    figure?.swing(swing.cycle, at, swing.durationMs)
    const swings = this.swings.get(pieceId) ?? new Set()
    this.swings.set(pieceId, swings)
    const timer = this.scene.time.delayedCall(swing.impactMs, () => {
      swings.delete(timer)
      if (swings.size === 0 && this.swings.get(pieceId) === swings) this.swings.delete(pieceId)
      figure?.holdPose(holdMs(isLast))
      const loudness = loudnessAt(at, this.parts.ear())
      const edge = swing.cycle === CHARACTER_CYCLE.chop ? figure?.axeEdge : undefined
      lands(deed, { foot: figure?.ground ?? at, edge, isOwn: false, loudness })
    })
    swings.add(timer)
  }

  /** This player brought the thing down first: the swings on their way to it have nothing left to strike. */
  drop(pieceId: number): void {
    this.swings.get(pieceId)?.forEach((swing) => swing.remove())
    this.swings.delete(pieceId)
  }

  /** What came out of a rock lies at `from` (world px): it flies to whoever broke it and is gone. */
  picksUp(sessionId: string, iconId: string, from: Vec2, scale: number): void {
    const feel = OTHERS_LOOT_FEEL
    const figure = this.figureOf(sessionId)
    const item = this.scene.add
      .image(from.x, from.y, ICONS_KEY, iconFrame(this.scene, iconId))
      .setOrigin(0.5, 0.8)
      .setScale(scale)
      .setDepth(depthOfFoot(from.y))
    const to = vec2(from.x, from.y)
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: feel.ms,
      ease: feel.ease,
      onUpdate: (tween) => {
        const share = tween.getValue() ?? 1
        if (figure && !figure.gone) {
          to.x = figure.foot.x
          to.y = figure.foot.y - figure.head * feel.toHeightShare
          item.setDepth(Math.max(item.depth, figure.sprite.depth + 1))
        }
        item
          .setPosition(Math.round(from.x + (to.x - from.x) * share), Math.round(from.y + (to.y - from.y) * share))
          .setScale(scale * (1 + (feel.endScale - 1) * share))
      },
      onComplete: () => item.destroy(),
    })
  }

  private readonly landsPlainly = ({ action, at }: Deed, { loudness }: Blow): void => {
    const { effect, sound } = DEED_LOOK[action]
    this.effects.playAtPoint(effect, at.x, at.y)
    if (loudness > 0) this.parts.audio().play(sound, undefined, loudness)
  }
}
