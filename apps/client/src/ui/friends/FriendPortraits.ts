import type { CharacterLook } from '@ff2/shared'
import type Phaser from 'phaser'
import { CHARACTER_CYCLE, PORTRAIT_SHEET_SUFFIX } from '../../constants/character'
import { FRIEND_PORTRAIT } from '../../constants/friends'
import { layersInfoKey, wornWithin, type CharacterLayersInfo } from '../../entities/characterLook'
import { Paperdoll } from '../../entities/Paperdoll'
import { paintHeadPortrait } from '../headPortrait'

/**
 * Friends' heads for the friends list (#166), cut round from each friend's own look. A look is baked in the
 * character screen's bigger sheets, its standing cycle only (the smallest bake), one at a time, its head painted into a small texture kept for the game, then the bake is let
 * go: a list of friends never holds their whole sheets. The same look is painted once.
 */
export class FriendPortraits {
  /** The bake after which the next one starts (bakes are big: never two at once). */
  private queue: Promise<unknown> = Promise.resolve()
  private readonly asked = new Map<string, Promise<string | undefined>>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly radius: number = FRIEND_PORTRAIT.radius,
  ) {}

  /** The texture key of the look's head once painted; undefined when it could not be (the list keeps its backdrop). */
  portraitOf(look: CharacterLook): Promise<string | undefined> {
    const key = `${FRIEND_PORTRAIT.keyPrefix}${this.radius}:${JSON.stringify(look)}`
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
    let doll: Paperdoll | undefined
    try {
      doll = new Paperdoll(this.scene, this.portraitLook(look), [CHARACTER_CYCLE.portrait], PORTRAIT_SHEET_SUFFIX)
      await doll.ready
      const sprite = doll.sprite.setVisible(false)
      const lookKey = sprite.texture.key
      if (!sprite.active || !this.scene.textures.get(lookKey).has(FRIEND_PORTRAIT.frame)) return undefined
      // A baked look's frames are trimmed: the foot sits in the untrimmed frame (`realWidth`), which the stamp keeps.
      const frame = this.scene.textures.getFrame(lookKey, FRIEND_PORTRAIT.frame)
      paintHeadPortrait(
        this.scene,
        {
          key,
          frame: FRIEND_PORTRAIT.frame,
          radius: this.radius,
          focusBelowHead: FRIEND_PORTRAIT.focusBelowHead,
          headAboveFoot: FRIEND_PORTRAIT.headAboveFoot,
        },
        lookKey,
        sprite.originX * frame.realWidth,
        sprite.originY * frame.realHeight,
      )
      return key
    } catch (error) {
      console.error("[friends] could not paint a friend's head", error)
      this.asked.delete(key)
      return undefined
    } finally {
      doll?.sprite.destroy()
    }
  }

  /** The look as the portrait sheets can dress it: what their wardrobe lacks stays off (only the head shows). */
  private portraitLook(look: CharacterLook): CharacterLook {
    const sheetLook = { ...look, body: `${look.body}${PORTRAIT_SHEET_SUFFIX}` }
    const info = this.scene.cache.json.get(layersInfoKey(sheetLook)) as CharacterLayersInfo | undefined
    return info ? wornWithin(look, info) : look
  }
}
