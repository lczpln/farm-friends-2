import {
  CAST_PHASE,
  castPhaseOf,
  FARM_MSG,
  readCastView,
  tileToWorld,
  vec2,
  type CastPhase,
  type CastView,
  type FarmerView,
  type LineEnd,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { loudnessAt } from '../audio/earshot'
import { SOUND } from '../constants/audio'
import { CHARACTER_CYCLE } from '../constants/character'
import { BOBBER, OTHERS_FISHING, ROD } from '../constants/fishing'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { onRoomMessage } from '../net/onRoomMessage'
import type { AimedCycle, RemoteFarmers, RemoteFigure } from '../net/RemoteFarmers'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { WaterFloat } from '../world/water/waterRings'
import { FishingLine } from './FishingLine'
import { OthersCatch } from './OthersCatch'

/** Another player with a line in the water. */
interface Angler {
  /** The state's text this was read from. */
  json: string
  cast: CastView
  line: FishingLine
  /** Where the float lies (world px). */
  float: Vec2
  /** Scene time the rod starts throwing, for a cast seen from its start. */
  thrownAt: number | undefined
  /** The room said how it ended; the state still has the line for a moment. */
  isOver: boolean
}

export interface OthersFishingParts {
  scene: Phaser.Scene
  room: Room
  remote: RemoteFarmers
  /** The server's clock: bites are on it. */
  now: () => number
  /** Where this player stands (tiles). */
  ear: () => Vec2
  toScreen: (world: ScreenPoint) => ScreenPoint
  play: (soundId: string, semitones: number, gain: number) => void
}

/**
 * The other players fishing on this map, from the room's state (Lucas 2026-12-26: they stood still, alone). They cast
 * with their own rod, hold it out, haul while the fish fights, and what they land shows over their hat. The fight's
 * ring and bar are only for who plays it.
 */
export class OthersFishing implements NameNeighbour {
  private readonly anglers = new Map<string, Angler>()
  private readonly catches = new Map<string, OthersCatch>()

  constructor(private readonly parts: OthersFishingParts) {
    const stop = onRoomMessage<LineEnd>(parts.room, FARM_MSG.lineEnd, (end) => this.cameIn(end))
    parts.scene.events.once('shutdown', stop)
  }

  /** What an angler is seen doing, turned to their float; undefined for who is not fishing. */
  gestureOf(sessionId: string): AimedCycle | undefined {
    const angler = this.anglers.get(sessionId)
    if (!angler || angler.isOver) return undefined
    const isFighting = this.phaseOf(angler) === CAST_PHASE.fighting
    return { cycle: isFighting ? CHARACTER_CYCLE.reel : CHARACTER_CYCLE.fish, x: angler.cast.x, y: angler.cast.y }
  }

  /** One float on the water, for the water to ring round it. */
  get float(): WaterFloat | undefined {
    for (const { line } of this.anglers.values()) if (line.float) return line.float
    return undefined
  }

  /** What each angler is doing and the words over a catch (scripted checks). */
  get shown(): { phases: CastPhase[]; catches: string[] } {
    return {
      phases: [...this.anglers.values()].filter(({ isOver }) => !isOver).map((angler) => this.phaseOf(angler)),
      catches: [...this.catches.values()].flatMap(({ text }) => (text ? [text] : [])),
    }
  }

  /** Each frame, once everybody stands where they are drawn. */
  update(): void {
    this.followState()
    const time = this.parts.scene.time.now
    for (const [sessionId, angler] of this.anglers) this.draw(this.parts.remote.figureOf(sessionId)!, angler, time)
    for (const [sessionId, shown] of this.catches) {
      const figure = this.parts.remote.figureOf(sessionId)
      if (figure && shown.update(figure.foot, time)) continue
      shown.destroy()
      this.catches.delete(sessionId)
    }
  }

  /** A name keeps off the rod and the fish held over its owner's hat. */
  appendToNames(around: NameSurroundings): void {
    const { halfWidth, top, bottom } = OTHERS_FISHING.rod
    for (const [sessionId, { isOver }] of this.anglers) {
      const foot = this.parts.remote.footOf(sessionId)
      if (isOver || !foot) continue
      const { x, y } = foot
      around.boxes.push({ left: x - halfWidth, right: x + halfWidth, top: y - top, bottom: y - bottom })
    }
    for (const shown of this.catches.values()) if (shown.box) around.boxes.push(shown.box)
  }

  private followState(): void {
    const { farmers } = this.parts.room.state as { farmers?: Map<string, FarmerView> }
    for (const [sessionId, angler] of this.anglers) {
      if (farmers?.get(sessionId)?.cast && this.parts.remote.figureOf(sessionId)) continue
      angler.line.destroy()
      this.anglers.delete(sessionId)
    }
    for (const [sessionId, figure] of this.parts.remote.figures) {
      const json = farmers?.get(sessionId)?.cast ?? ''
      const known = this.anglers.get(sessionId)
      if (json === (known?.json ?? '')) continue
      const cast = readCastView(json)!
      if (known?.cast.castAt === cast.castAt) Object.assign(known, { json, cast })
      else this.threw(sessionId, figure, json, cast)
    }
  }

  private threw(sessionId: string, figure: RemoteFigure, json: string, cast: CastView): void {
    const { scene, now, ear, play } = this.parts
    this.anglers.get(sessionId)?.line.destroy()
    this.catches.get(sessionId)?.destroy()
    this.catches.delete(sessionId)
    const isFresh = now() - cast.castAt < OTHERS_FISHING.freshCastMs
    const float = tileToWorld(cast.x, cast.y, vec2())
    const line = new FishingLine(scene)
    line.place({ x: figure.foot.x, y: figure.foot.y - BOBBER.handLiftPx }, float)
    const thrownAt = isFresh ? scene.time.now : undefined
    this.anglers.set(sessionId, { json, cast, line, float, thrownAt, isOver: false })
    if (!isFresh) return
    figure.swing(CHARACTER_CYCLE.cast, cast, ROD.castMs)
    play(SOUND.drawWater, 0, loudnessAt(cast, ear()))
  }

  private draw(figure: RemoteFigure, angler: Angler, time: number): void {
    const { line, cast, thrownAt, isOver } = angler
    const isStillThrowing = thrownAt !== undefined && time - thrownAt < ROD.lineAfterMs
    if (isOver || isStillThrowing) return line.clear()
    const tip = figure.pointOf(ROD.tipPoint)
    if (tip) line.moveHand(tip.x, tip.y)
    // The float stays under and the water splashes for as long as a fish is on it.
    const hasFish = this.phaseOf(angler) !== CAST_PHASE.floating
    line.draw(time, hasFish ? 1 : 0, hasFish ? Math.max(0, this.parts.now() - cast.biteAt) : null)
  }

  private cameIn(end: LineEnd): void {
    const { scene, remote, ear, play, toScreen } = this.parts
    const figure = remote.figureOf(end.sessionId)
    const angler = this.anglers.get(end.sessionId)
    if (!figure || !angler) return
    angler.isOver = true
    this.catches.get(end.sessionId)?.destroy()
    this.catches.set(end.sessionId, new OthersCatch(scene, end, angler.float, toScreen))
    play(SOUND.bobberSplash, 0, loudnessAt(angler.cast, ear()))
  }

  private phaseOf({ cast }: Angler): CastPhase {
    return castPhaseOf(cast, this.parts.now())
  }
}
