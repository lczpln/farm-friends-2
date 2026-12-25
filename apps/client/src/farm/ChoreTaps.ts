import { tileToWorld, vec2, WILD_FRAME, wildSheetOf } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { ChorePins } from '../chores/ChorePins'
import type { FarmerChores } from '../chores/FarmerChores'
import { SOUND } from '../constants/audio'
import { ACTION, CHORE_TARGET, DOUBLE_TAP_MS } from '../constants/interaction'
import { isWildAction } from '../constants/wilds'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { Interactable } from '../interaction/Interactable'
import type { Interactions } from '../interaction/Interactions'
import type { WorldWalker } from '../world/WorldWalker'

const CELL_CENTRE = 0.5

/**
 * Whether one tap says it all while he works: weeds, rocks and stumps have one tool and are cleared for good. A tree
 * leaves a stump and covers much of the ground behind it, and what is gathered by hand shows the hand first (Lucas
 * 2026-12-25): both ask with their bubbles.
 */
export function joinsWithOneTap(stage: string | null): boolean {
  const sheet = stage === null ? undefined : wildSheetOf(stage)
  return sheet !== undefined && sheet.tool !== null && sheet.after.stage !== WILD_FRAME.stump
}

export interface ChoreTapParts {
  scene: Phaser.Scene
  chores: FarmerChores
  pins: ChorePins
  interactions: Interactions
  bubbles: ActionBubbles
  audio: GameAudio
  walker: Pick<WorldWalker, 'stopFollowing'>
  /** The frame a wild thing stands as now. */
  stageOf: (pieceId: number) => string | null
}

/**
 * How taps speak to the farmer's queue (Lucas 2026-12-25, "Fila de um toque"): while he works, one tap puts weeds, a
 * rock or a stump in it and one tap takes out what waits; a tap on a number picks its thing out and opens its bubbles.
 */
export class ChoreTaps {
  private lastTap = { pieceId: Number.NaN, at: Number.NEGATIVE_INFINITY }

  constructor(private readonly parts: ChoreTapParts) {}

  /**
   * What the number at a world point stands on, as if it had been tapped itself; undefined when no number was meant. A
   * near miss counts too, unless the finger is on something else (`over`).
   */
  numberAt(x: number, y: number, over: readonly Phaser.GameObjects.GameObject[]): Interactable | undefined {
    const { chores, pins, interactions } = this.parts
    const chore = chores.find(pins.choreAt(x, y, over.length === 0))
    if (!chore) return undefined
    const { work } = chore
    if (work.kind !== 'plots') return interactions.onPiece(work.pieceId)
    const { u, v } = work.cell
    const centre = vec2(u + CELL_CENTRE, v + CELL_CENTRE)
    const anchor = tileToWorld(centre.x, centre.y, vec2())
    return { target: CHORE_TARGET, anchor, tile: centre, actions: [], outline: { cell: vec2(u, v) }, choreId: chore.id }
  }

  /** While he works: puts the tapped thing in the queue or takes it out. False when its bubbles are to open, as ever. */
  tap({ pieceId, actions }: Interactable): boolean {
    const { chores, stageOf } = this.parts
    if (!chores.isBusy || pieceId === undefined) return false
    if (this.isSecondTap(pieceId)) return true
    const chore = chores.onPiece(pieceId)
    if (chore?.started) return false
    if (chore) {
      this.drop(chore.id)
      return true
    }
    const action = actions.find(isWildAction)
    if (!action || !joinsWithOneTap(stageOf(pieceId))) return false
    this.parts.walker.stopFollowing()
    if (chores.addWild(pieceId, action)) this.parts.audio.playInRow(SOUND.tap)
    return true
  }

  /** What the bubbles offer on a thing he was told to do: going there, or taking it out. They open clear of its pin. */
  offered(target: Interactable): Interactable | undefined {
    const { chores, pins } = this.parts
    const chore = chores.find(target.choreId) ?? chores.onPiece(target.pieceId)
    if (!chore) return undefined
    const tip = pins.tipOf(chore.id)
    const anchor = tip ? vec2(tip.x, Math.min(tip.y, target.anchor.y)) : target.anchor
    return { ...target, anchor, choreId: chore.id, actions: [ACTION.walk, ACTION.dropChore] }
  }

  drop(choreId: number | undefined): void {
    const { chores, audio } = this.parts
    const chore = chores.find(choreId)
    if (!chore) return
    audio.play(SOUND.close)
    chores.drop(chore.id)
  }

  /** Each frame: bubbles on something that is done have nothing left to offer. */
  update(): void {
    const { bubbles, chores } = this.parts
    if (bubbles.selectedChore !== undefined && !chores.find(bubbles.selectedChore)) bubbles.close()
  }

  /** A quick second tap on the same thing is a habit, not a change of mind: it would take out what the first put in. */
  private isSecondTap(pieceId: number): boolean {
    const at = this.parts.scene.time.now
    const isSecond = pieceId === this.lastTap.pieceId && at - this.lastTap.at <= DOUBLE_TAP_MS
    this.lastTap = { pieceId, at }
    return isSecond
  }
}
