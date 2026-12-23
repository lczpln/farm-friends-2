import { fishItemId, fishOf, RIVER_MSG, type RiverCatch } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { FISHING_TEXT, OTHERS_CATCH } from '../constants/fishing'
import { FEEL } from '../constants/ui'
import { onRoomMessage } from '../net/onRoomMessage'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import { PaperLabel } from '../ui/kit/PaperLabel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'

interface Showing {
  label: PaperLabel
  sessionId: string
  text: string
  iconId: string
  until: number
}

/**
 * What the other anglers on the river land (#275): the room tells everyone, and the fish's name and size, with its
 * icon, float over the catcher's head for a moment, following them if they walk off. One's own catch shows through
 * FishingSpot, as at home.
 */
export class OthersCatches {
  private readonly showings = new Map<string, Showing>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly remote: RemoteFarmers,
    private readonly toScreen: (world: ScreenPoint) => ScreenPoint,
    private readonly play: (soundId: string) => void,
  ) {
    onRoomMessage<RiverCatch>(room, RIVER_MSG.caught, (message) => this.show(message))
  }

  /** The labels showing now (scripted checks). */
  get shownTexts(): string[] {
    return [...this.showings.values()].map((showing) => showing.text)
  }

  private show(message: RiverCatch): void {
    const sessionId = this.sessionOf(message.playerId)
    if (!sessionId || sessionId === this.room.sessionId) return
    const fish = fishOf(message.fishId)
    if (!fish) return
    const showing = this.showings.get(message.playerId) ?? {
      label: new PaperLabel(this.scene),
      sessionId,
      text: '',
      iconId: '',
      until: 0,
    }
    showing.text = FISHING_TEXT.caught(fish.name, message.sizeCm)
    showing.iconId = fishItemId(fish)
    showing.until = this.scene.time.now + OTHERS_CATCH.showMs
    this.showings.set(message.playerId, showing)
    this.place(showing)
    this.play(SOUND.bobberSplash)
  }

  /** Each frame: the labels follow their anglers and fold away when their time is up. */
  update(): void {
    for (const [playerId, showing] of this.showings) {
      const foot = this.remote.footOf(showing.sessionId)
      if (!foot || this.scene.time.now >= showing.until) {
        showing.label.shrinkAway(OTHERS_CATCH.shrinkMs, OTHERS_CATCH.shrinkTo)
        this.showings.delete(playerId)
        continue
      }
      this.place(showing)
    }
  }

  private place(showing: Showing): void {
    const foot = this.remote.footOf(showing.sessionId)
    if (!foot) return
    const head = this.toScreen({ x: foot.x, y: foot.y - OTHERS_CATCH.liftPx })
    showing.label.showAt(showing.text, head.x, head.y - FEEL.toastHeight, showing.iconId)
  }

  private sessionOf(playerId: string): string | undefined {
    const farmers = (this.room.state as { farmers?: Map<string, { playerId: string }> }).farmers
    let found: string | undefined
    farmers?.forEach((view, sessionId) => {
      if (view.playerId === playerId) found = sessionId
    })
    return found
  }
}
