import { DEED, FARM_MSG, vec2, type ReactionId, type ReactRequest, type Vec2 } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { ACTION, FARMER_TARGET } from '../constants/interaction'
import {
  FARMER_TAP_HALF_WIDTH,
  REACTION_ARC_OVER_HEAD_PX,
  REACTION_BUBBLES,
  REACTION_SOUND,
} from '../constants/reactions'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction, OwnFarmer } from '../interaction/Interactable'
import type { Interactions } from '../interaction/Interactions'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import { sendIfOpen } from '../net/sendIfOpen'
import { ReactionPace } from './ReactionPace'
import { Stickers } from './Stickers'

export interface SceneReactionsParts {
  room: Room
  player: Player
  others: RemoteFarmers | undefined
  interactions: Interactions
  bubbles: ActionBubbles
  audio: () => GameAudio
}

const OWN = 'own'

/**
 * The stickers of a map (Lucas 2026-12-30): a tap on one's own farmer opens them in the same arc as the seeds, and the
 * one picked shows over their head to everybody there. Nothing anybody is at stops for it. Every map makes one, and
 * asks `choose` first of all what a bubble is about.
 */
export class SceneReactions {
  readonly stickers: Stickers
  private readonly pace = new ReactionPace()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parts: SceneReactionsParts,
  ) {
    this.stickers = new Stickers(scene)
    parts.audio().load(Object.values(REACTION_SOUND))
    const { interactions, others } = parts
    interactions.ownFarmer = (x, y) => this.under(x, y)
    others?.keepNamesOff(this.stickers)
    others?.deeds.begins(DEED.react, ({ sessionId, reaction }, loudness) => {
      if (reaction) this.showOther(others, sessionId, reaction, loudness)
    })
    // After the scene moved everybody.
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.update, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.update, this)
      this.stickers.close()
    })
  }

  /** The player's own farmer where a point (world px) is on them. */
  under(x: number, y: number): OwnFarmer | undefined {
    const { sprite, headAboveFoot } = this.parts.player
    const isOn = Math.abs(x - sprite.x) <= FARMER_TAP_HALF_WIDTH && y <= sprite.y && y >= sprite.y - headAboveFoot
    return sprite.visible && isOn ? this.farmer() : undefined
  }

  /** What a chosen bubble does here; false when it is about something else. */
  choose({ action, reaction, tile }: ChosenAction): boolean {
    if (action === ACTION.react) {
      const { anchor, outline, options } = this.farmer()
      this.parts.bubbles.showSeeds({ target: FARMER_TARGET, anchor, outline, tile, actions: [] }, options)
      this.parts.audio().play(SOUND.bubbles)
      return true
    }
    if (action !== ACTION.sendReaction || !reaction) return false
    this.pace.pick(reaction)
    return true
  }

  private overHead(): Vec2 {
    const { sprite, headAboveFoot } = this.parts.player
    return vec2(sprite.x, sprite.y - headAboveFoot + REACTION_ARC_OVER_HEAD_PX)
  }

  private farmer(): OwnFarmer {
    const { player } = this.parts
    const { sprite, horse } = player
    return {
      anchor: this.overHead(),
      // One rim round rider and horse.
      outline: horse ? { images: [horse.body, sprite], baseDepth: horse.body.depth } : { images: [sprite] },
      options: REACTION_BUBBLES,
    }
  }

  private update(): void {
    const next = this.pace.next(this.scene.time.now)
    if (next) this.send(next)
    if (this.parts.bubbles.isOpen) this.parts.bubbles.followFarmer(this.overHead())
    this.stickers.update()
  }

  private send(reaction: ReactionId): void {
    const { room, player, audio } = this.parts
    if (!sendIfOpen(room, FARM_MSG.react, { reaction } satisfies ReactRequest)) return
    const { sprite } = player
    this.stickers.show(OWN, reaction, () => ({ foot: sprite, head: player.headAboveFoot, isShown: sprite.visible }))
    audio().play(REACTION_SOUND[reaction])
  }

  private showOther(others: RemoteFarmers, sessionId: string, reaction: ReactionId, loudness: number): void {
    this.stickers.show(sessionId, reaction, () => {
      const figure = others.figureOf(sessionId)
      return figure && !figure.gone ? { foot: figure.foot, head: figure.head, isShown: figure.isDressed } : undefined
    })
    if (loudness > 0) this.parts.audio().play(REACTION_SOUND[reaction], undefined, loudness)
  }
}
