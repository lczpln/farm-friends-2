import type { CharacterLook } from '@ff2/shared'
import type Phaser from 'phaser'
import { FRIEND_PORTRAIT } from '../../constants/friends'
import { walkingHead } from '../headPortrait'

/**
 * Friends' heads for the friends list (#166), cut round from each friend's own look: the head on their gate's plaque.
 * Looks are baked one at a time, the head painted into a small texture kept for the game, then the bake is let go: a
 * list of friends never holds their whole sheets. The same look is painted once.
 */
export class FriendPortraits {
  /** The bake after which the next one starts (bakes are big: never two at once). */
  private queue: Promise<unknown> = Promise.resolve()
  private readonly asked = new Map<string, Promise<string | undefined>>()

  constructor(private readonly scene: Phaser.Scene) {}

  /** The texture key of the look's head once painted; undefined when it could not be (the list keeps its backdrop). */
  portraitOf(look: CharacterLook): Promise<string | undefined> {
    const key = `${FRIEND_PORTRAIT.keyPrefix}${JSON.stringify(look)}`
    if (this.scene.textures.exists(key)) return Promise.resolve(key)
    let painted = this.asked.get(key)
    if (!painted) {
      painted = this.queue.then(() => this.paint(look, key))
      // One head that cannot be painted never holds back the ones after it.
      this.queue = painted.catch(() => undefined)
      this.asked.set(key, painted)
    }
    return painted
  }

  private async paint(look: CharacterLook, key: string): Promise<string | undefined> {
    if (!this.scene.sys.isActive()) return undefined
    try {
      return await walkingHead(this.scene, look, key, FRIEND_PORTRAIT.radius)
    } catch (error) {
      console.error("[friends] could not paint a friend's head", error)
      this.asked.delete(key)
      return undefined
    }
  }
}
