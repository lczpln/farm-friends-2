import { TRAIL_GATE_KIND, type FriendRequestReply, type TrailGate } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { FRIENDS_ICON, FRIENDS_TEXT } from '../constants/friends'
import { GATE_CLOSED } from '../constants/trail'
import { FriendBook } from '../state/FriendBook'
import { friendRefusalText } from '../ui/friends/friendRefusal'
import { GATE_BADGE, type TrailGateWatch } from './TrailGateWatch'

export interface GateFriendshipParts {
  scene: Phaser.Scene
  watch: TrailGateWatch
  audio: GameAudio
  notify: (text: string, icon: string) => void
}

/**
 * What the gate of somebody who is no friend yet says and asks (Lucas 2026-12-18): the same request as the friends
 * sheet's Pedir; going in waits for their yes.
 */
export class GateFriendship {
  /** A request on its way: a second tap waits for it. */
  private asking = false

  constructor(private readonly parts: GateFriendshipParts) {}

  get isAsking(): boolean {
    return this.asking
  }

  /** The gate is closed: says so and answers true. */
  isShut(gate: TrailGate): boolean {
    if (!this.parts.watch.isClosed(gate)) return false
    this.parts.notify(GATE_CLOSED.notice(gate.owner), FRIENDS_ICON.friends)
    return true
  }

  /** The room says they are no friends after all: perhaps the gate closed meanwhile. */
  async lookAgain(gate: TrailGate): Promise<void> {
    await this.parts.watch.refresh()
    if (this.isHere) this.isShut(gate)
  }

  /** A refusal is quiet, so the list is asked for again: a request that is gone turns the plaque back without a word. */
  async tellWaiting(gate: TrailGate): Promise<void> {
    const { scene, watch, notify } = this.parts
    await FriendBook.of(scene.game).refresh()
    if (this.isHere && watch.badgeOf(gate) === GATE_BADGE.waiting)
      notify(FRIENDS_TEXT.waitingFor(gate.owner), FRIENDS_ICON.request)
  }

  async ask(gate: TrailGate): Promise<void> {
    if (this.asking) return
    const { scene, watch, audio, notify } = this.parts
    const { owner } = gate
    this.asking = true
    try {
      const isCurrent = await watch.refresh()
      if (!this.isHere || this.isShut(gate)) return
      if (gate.kind === TRAIL_GATE_KIND.friend) return notify(FRIENDS_TEXT.alreadyFriends(owner), FRIENDS_ICON.friend)
      if (!isCurrent) return notify(FRIENDS_TEXT.offline, FRIENDS_ICON.friends)
      const reply = await FriendBook.of(scene.game).request(owner)
      if (!this.isHere) return
      audio.play(SOUND.confirm)
      notify(answerText(reply), reply.outcome === 'enviado' ? FRIENDS_ICON.request : FRIENDS_ICON.friend)
    } catch (error) {
      if (!this.isHere) return
      audio.play(SOUND.denied)
      notify(friendRefusalText(error), FRIENDS_ICON.friends)
    } finally {
      this.asking = false
    }
  }

  /** The trail this gate stands on is still the one on the screen. */
  private get isHere(): boolean {
    const { scene, watch } = this.parts
    return scene.scene.isActive() && !watch.isOver
  }
}

function answerText({ outcome, name }: FriendRequestReply): string {
  if (outcome === 'amigos') return FRIENDS_TEXT.alreadyFriends(name)
  return outcome === 'aceito' ? FRIENDS_TEXT.nowFriends(name) : FRIENDS_TEXT.sentTo(name)
}
