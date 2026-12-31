import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { ACTION, CHORE_TARGET } from '../constants/interaction'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { Interactable } from '../interaction/Interactable'
import type { ChorePins } from './ChorePins'
import type { FarmerChores } from './FarmerChores'

const CELL_CENTRE = 0.5

/** The things of a map he may be told to clear, by piece id: its `Interactions`, or what draws them (the Brejo). */
export interface ChoreThings {
  /** What a tap on one offers, wherever the finger was; undefined when it is gone. */
  onPiece(pieceId: number): Interactable | undefined
  /** Its picture as it stands now; undefined when it is gone. */
  imageOf(pieceId: number): Phaser.GameObjects.Image | undefined
  /** The pictures of all that take taps. */
  readonly images: readonly Phaser.GameObjects.Image[]
}

export interface ChoreTapParts {
  chores: FarmerChores
  pins: ChorePins
  things: ChoreThings
  bubbles: ActionBubbles
  audio: GameAudio
}

/**
 * What a tap means on what the farmer was told to do. Things join his queue by the action in their bubbles, as they
 * always do (Lucas 2026-12-25: every thing by its action, or none); on what is in it, or on its number, the bubbles
 * offer to go there or to take it out.
 */
export class ChoreTaps {
  constructor(private readonly parts: ChoreTapParts) {}

  /**
   * What the number at a world point stands on, as if it had been tapped itself; undefined when no number was meant. A
   * near miss counts too, unless the finger is on something else (`over`).
   */
  numberAt(x: number, y: number, over: readonly Phaser.GameObjects.GameObject[]): Interactable | undefined {
    const { chores, pins, things } = this.parts
    const chore = chores.find(pins.choreAt(x, y, over.length === 0))
    if (!chore) return undefined
    const { work } = chore
    if (work.kind === 'wild') return things.onPiece(work.pieceId)
    if (work.kind === 'errand') {
      const tapped = work.errand.tapped()
      return tapped && { ...tapped, choreId: chore.id }
    }
    const { u, v } = work.cell
    const centre = vec2(u + CELL_CENTRE, v + CELL_CENTRE)
    const anchor = tileToWorld(centre.x, centre.y, vec2())
    return { target: CHORE_TARGET, anchor, tile: centre, actions: [], outline: { cell: vec2(u, v) }, choreId: chore.id }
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
}
