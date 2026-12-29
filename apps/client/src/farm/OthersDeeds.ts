import {
  FARM_MSG,
  tileKey,
  vec2,
  type AreaCell,
  type Deed,
  type DeedAction,
  type DeedNotice,
  type DeedOf,
  type DoneBy,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { loudnessAt } from '../audio/earshot'
import type { GameAudio } from '../audio/GameAudio'
import { DEED_LOOK, OTHERS_AT_WORK } from '../constants/deeds'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { CHARACTER_CYCLE, HAND_POINT } from '../constants/character'
import { OTHERS_LOOT_FEEL } from '../constants/wilds'
import { AREA_FEEL } from '../constants/workArea'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { onRoomMessage } from '../net/onRoomMessage'
import type { RemoteFigure } from '../net/RemoteFarmers'
import { iconFrame } from '../ui/icons'
import type { Blow } from './TreeChop'
import { showOthersMeals } from './othersMeals'
import { PowderThrow } from './PowderThrow'
import { WorkEffects } from './WorkEffects'

/** What a map shows of its own as somebody's tool bites. */
type Lands<Seen extends Deed = Deed> = (deed: Seen, blow: Blow) => void
type Told<Action extends DeedAction> = DeedOf<Action> & DoneBy
/** What a map has to show of an action. */
interface OnThisMap {
  /** As they set about it. */
  begins?: (deed: DeedNotice, loudness: number) => void
  /** In place of its plain look. */
  shows?: Lands<DeedNotice>
  /** Beside its plain look. */
  changes?: Lands<DeedNotice>
}
/** A thing by its id, a cell by its key. */
type Held = number | string

function heldBy(deed: Deed): Held[] {
  const cells = 'cells' in deed ? deed.cells.map(({ u, v }) => tileKey(u, v)) : []
  return deed.pieceId === undefined ? cells : [...cells, deed.pieceId]
}
const isLastOf = (deed: Deed): boolean => 'isLast' in deed && deed.isLast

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
 * thing stands as it was (`holds`, `holdsCell`). A map says with `shows` or `changes` what a deed does to its things;
 * without that the swing, its sound and its chips show all the same.
 */
export class OthersDeeds implements NameNeighbour {
  /** The swings on their way to each thing and cell. */
  private readonly swings = new Map<Held, Set<Phaser.Time.TimerEvent>>()
  private readonly here = new Map<DeedAction, OnThisMap>()
  /** Until when (scene ms) each player counts as at work. */
  private readonly atWorkUntil = new Map<string, number>()
  /** What each player set about and has not done yet: the thing, and when (scene ms) their swing on it lands. */
  private readonly begun = new Map<string, { pieceId?: number; landsAt: number }>()
  /** When the last blows that were heard landed (scene ms). */
  private heardAt: number[] = []
  private readonly effects: WorkEffects
  private readonly powder: PowderThrow

  constructor(
    private readonly scene: Phaser.Scene,
    room: Room,
    /** Whoever sits there, as drawn. */
    readonly figureOf: (sessionId: string) => RemoteFigure | undefined,
    private readonly parts: DeedsParts,
  ) {
    this.effects = new WorkEffects(scene)
    this.powder = new PowderThrow(scene)
    showOthersMeals(scene, this, parts.audio)
    const stop = onRoomMessage<DeedNotice>(room, FARM_MSG.deed, (deed) => {
      if (parts.isWatching?.() ?? true) this.onceDrawn(deed, () => this.told(deed))
    })
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
  }

  /** What an action does to the things of this map, in place of its plain look. */
  shows<Action extends DeedAction>(action: Action, lands: Lands<Told<Action>>): void {
    this.onThisMap(action).shows = lands as unknown as Lands<DeedNotice>
  }

  /** What an action leaves on this map, as its plain look plays. */
  changes<Action extends DeedAction>(action: Action, lands: Lands<Told<Action>>): void {
    this.onThisMap(action).changes = lands as unknown as Lands<DeedNotice>
  }

  /** What is seen from the moment they set about it. */
  begins<Action extends DeedAction>(action: Action, run: (deed: Told<Action>, loudness: number) => void): void {
    this.onThisMap(action).begins = run as unknown as OnThisMap['begins']
  }

  private onThisMap(action: DeedAction): OnThisMap {
    const here = this.here.get(action) ?? {}
    this.here.set(action, here)
    return here
  }

  /** Whether a thing still has to look as it was before the blow on its way. */
  holds(pieceId: number): boolean {
    return this.swings.has(pieceId)
  }

  /** Whether a cell still has to look as it was before the tool on its way. */
  holdsCell({ u, v }: AreaCell): boolean {
    return this.swings.has(tileKey(u, v))
  }

  /** What nobody was seen doing here yet may have no drawings: a deed that can wait is shown whole once they are in. */
  private onceDrawn({ sessionId, action }: DeedNotice, show: () => void): void {
    const { swing, waitsForDrawings } = DEED_LOOK[action]
    const figure = this.figureOf(sessionId)
    if (!waitsForDrawings || !swing || !figure || figure.knows(swing.cycle)) return show()
    void figure.prepare(swing.cycle).then(() => {
      if (!figure.gone) show()
    })
  }

  private told(notice: DeedNotice): void {
    const { begins, shows, changes } = this.here.get(notice.action) ?? {}
    const lands: Lands<DeedNotice> = (deed, blow) => {
      changes?.(deed, blow)
      if (shows) shows(deed, blow)
      else this.landsPlainly(deed, blow, deed.sessionId)
    }
    if (notice.isBeginning) this.setsAbout(notice, begins)
    else this.play(DEED_LOOK[notice.action].isFromAfar ? undefined : notice.sessionId, notice, lands, begins)
  }

  /** The player on this seat does it: they swing, and `lands` runs as the tool bites. */
  play<Seen extends Deed>(
    sessionId: string | undefined,
    deed: Seen,
    lands: Lands<Seen>,
    begins?: (deed: Seen, loudness: number) => void,
  ): void {
    const figure = sessionId === undefined ? undefined : this.figureOf(sessionId)
    const { swing, holdMs } = DEED_LOOK[deed.action]
    const { at } = deed
    const isLast = isLastOf(deed)
    const landsInMs = this.landsInMs(sessionId, deed) ?? this.starts(sessionId, deed, begins, true)
    const held = heldBy(deed)
    const timer = this.scene.time.delayedCall(landsInMs, () => {
      for (const key of held) this.letGo(key, timer)
      const pauseMs = holdMs?.(isLast) ?? 0
      if (pauseMs > 0 && !figure?.gone) figure?.holdPose(pauseMs)
      const loudness = this.isHeard(isLast) ? loudnessAt(at, this.parts.ear()) : 0
      const edge = swing?.cycle === CHARACTER_CYCLE.chop ? figure?.axeEdge : undefined
      lands(deed, { foot: figure?.ground ?? at, edge, isOwn: false, loudness })
    })
    for (const key of held) this.swings.set(key, (this.swings.get(key) ?? new Set()).add(timer))
  }

  /** They set about something that takes a while: they are seen at it from now, and what it does comes once it is done. */
  private setsAbout(deed: DeedNotice, begins: OnThisMap['begins']): void {
    const landsAt = this.scene.time.now + this.starts(deed.sessionId, deed, begins, false)
    this.begun.set(deed.sessionId, { pieceId: deed.pieceId, landsAt })
  }

  /** How long what they set about earlier still takes, now that it is done; undefined for a deed told only once. */
  private landsInMs(sessionId: string | undefined, { pieceId }: Deed): number | undefined {
    if (sessionId === undefined) return undefined
    const begun = this.begun.get(sessionId)
    this.begun.delete(sessionId)
    return begun && begun.pieceId === pieceId ? Math.max(0, begun.landsAt - this.scene.time.now) : undefined
  }

  /**
   * Their name leaves the way of the tool and of what goes between their hands and the thing, then they swing; answers
   * in how long it lands. What `isDone` is told as it lands, so they are shown that much later until the swing is over:
   * they walk on only after it.
   */
  private starts<Seen extends Deed>(
    sessionId: string | undefined,
    deed: Seen,
    begins: ((deed: Seen, loudness: number) => void) | undefined,
    isDone: boolean,
  ): number {
    const { swing, inHands, soundBefore } = DEED_LOOK[deed.action]
    const { nameLeadMs, restMs } = OTHERS_AT_WORK
    const figure = sessionId === undefined ? undefined : this.figureOf(sessionId)
    const leadMs = sessionId === undefined ? 0 : nameLeadMs
    const landsInMs = leadMs + (swing?.impactMs ?? 0)
    if (sessionId !== undefined) {
      const busyMs = leadMs + (swing?.durationMs ?? 0) + restMs
      this.atWorkUntil.set(sessionId, this.scene.time.now + busyMs)
      figure?.fallBehind(isDone ? landsInMs : leadMs, busyMs)
    }
    const start = () => {
      if (swing && !figure?.gone) figure?.swing(swing.cycle, deed.at, swing.durationMs)
      if (swing && inHands && figure && !figure.gone) {
        const hands = () => (figure.gone ? undefined : figure.pointOf(HAND_POINT))
        this.effects.holdIn(inHands, hands, () => figure.sprite.depth, swing.impactMs)
      }
      const loudness = loudnessAt(deed.at, this.parts.ear())
      begins?.(deed, loudness)
      if (soundBefore && swing && loudness > 0) {
        const play = () => this.parts.audio().play(soundBefore.sound, undefined, loudness)
        this.scene.time.delayedCall(swing.impactMs - soundBefore.leadMs, play)
      }
    }
    if (leadMs > 0) this.scene.time.delayedCall(leadMs, start)
    else start()
    return landsInMs
  }

  private letGo(key: Held, swing: Phaser.Time.TimerEvent): void {
    const swings = this.swings.get(key)
    if (swings?.delete(swing) && swings.size === 0) this.swings.delete(key)
  }

  /** A name keeps off the tool its owner swings. */
  appendToNames(around: NameSurroundings): void {
    const { halfWidth, top, bottom } = OTHERS_AT_WORK.tool
    for (const [sessionId, until] of this.atWorkUntil) {
      const figure = this.figureOf(sessionId)
      if (!figure || this.scene.time.now >= until) {
        this.atWorkUntil.delete(sessionId)
        continue
      }
      const { x, y } = figure.foot
      around.boxes.push({ left: x - halfWidth, right: x + halfWidth, top: y - top, bottom: y - bottom })
    }
  }

  /** Many at work side by side are not a machine gun: few blows are heard at once. */
  private isHeard(isLast: boolean): boolean {
    const { most, withinMs } = OTHERS_AT_WORK.heard
    const { now } = this.scene.time
    this.heardAt = this.heardAt.filter((at) => now - at < withinMs)
    if (!isLast && this.heardAt.length >= most) return false
    this.heardAt.push(now)
    return true
  }

  /** This player brought the thing down first: the swings on their way to it have nothing left to strike. */
  drop(pieceId: number): void {
    this.swings.get(pieceId)?.forEach((swing) => swing.remove())
    this.swings.delete(pieceId)
  }

  /** What came out of a thing at `from` (world px) flies to whoever did it and is gone. */
  picksUp(sessionId: string, iconId: string, from: Vec2, scale: number = OTHERS_AT_WORK.itemScale): void {
    this.passes(sessionId, iconId, from, scale, true)
  }

  /** What they put in a thing flies from their hands to `into` (world px). */
  putsIn(sessionId: string, iconId: string, into: Vec2, scale: number = OTHERS_AT_WORK.itemScale): void {
    this.passes(sessionId, iconId, into, scale, false)
  }

  private passes(sessionId: string, iconId: string, thing: Vec2, scale: number, isTaken: boolean): void {
    const feel = OTHERS_LOOT_FEEL
    const figure = this.figureOf(sessionId)
    const hands = vec2(thing.x, thing.y)
    const item = this.scene.add
      .image(thing.x, thing.y, ICONS_KEY, iconFrame(this.scene, iconId))
      .setOrigin(0.5, 0.8)
      .setDepth(Math.max(DEPTH.handedItems, (figure?.sprite.depth ?? 0) + 1))
    const show = (share: number) => {
      if (figure && !figure.gone) {
        hands.x = figure.foot.x
        hands.y = figure.foot.y - figure.head * feel.toHeightShare
      }
      const [from, to] = isTaken ? [thing, hands] : [hands, thing]
      item
        .setPosition(Math.round(from.x + (to.x - from.x) * share), Math.round(from.y + (to.y - from.y) * share))
        .setScale(scale * (1 + (feel.endScale - 1) * share))
    }
    show(0)
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: feel.ms,
      ease: feel.ease,
      onUpdate: (tween) => show(tween.getValue() ?? 1),
      onComplete: () => item.destroy(),
    })
  }

  private landsPlainly(deed: Deed, { loudness }: Blow, sessionId: string): void {
    const { effect, sound } = DEED_LOOK[deed.action]
    if ('cells' in deed) this.landsOnCells(deed.action, deed.cells, sessionId)
    else if (effect) this.effects.playAtPoint(effect, deed.at.x, deed.at.y)
    if (sound && loudness > 0) this.parts.audio().play(sound, undefined, loudness)
  }

  /** As the doer sees it: drops or a seed fly onto the middle cell, and an area bursts from there out. */
  private landsOnCells(action: DeedAction, cells: readonly AreaCell[], sessionId: string): void {
    const { effect, arc, isPowder } = DEED_LOOK[action]
    const [middle] = cells
    if (!middle) return
    const figure = this.figureOf(sessionId)
    if (isPowder && figure && !figure.gone) this.powder.throwOn(figure, middle.u, middle.v)
    if (!effect) return
    const isThrown = arc && figure && !figure.gone
    if (isThrown) this.effects.throwOnto(arc, effect, figure.pointOf(arc.from), figure.sprite.depth, middle.u, middle.v)
    if (!isThrown || cells.length > 1) this.effects.playAcross(effect, cells, AREA_FEEL.staggerMs)
  }
}
