import { VILLAGE_NPCS, isVillageNpcId } from '@ff2/shared'
import Phaser from 'phaser'
import { headAboveFootOf } from '../../constants/village'
import { ENTRY_DOLL_CYCLES } from '../../constants/character'
import { FARMER_PIN } from '../../constants/ui'
import { Paperdoll } from '../../entities/Paperdoll'
import { paintHeadPortrait } from '../headPortrait'

/** The texture of a sender's head, cut round at `radius`. */
export const npcHeadKey = (npcId: string, radius: number): string => `letter-head-${npcId}-${radius}`

/**
 * A letter's sender's head (Lucas 2026-12-17): cut at run time from their baked look, like the farmer pin, found by
 * the letter's `from` in the NPC table, so a new NPC's letters carry their head with no change here. Their look is
 * baked once (idle only), stamped and let go; the head stays as its own small texture. Resolves to the texture key,
 * or undefined for a sender who is not in the table.
 */
export async function npcHead(
  scene: Phaser.Scene,
  npcId: string,
  radius: number,
  focusBelowHead: number,
): Promise<string | undefined> {
  const key = npcHeadKey(npcId, radius)
  if (scene.textures.exists(key)) return key
  if (!isVillageNpcId(npcId)) return undefined
  const doll = new Paperdoll(scene, VILLAGE_NPCS[npcId].look, ENTRY_DOLL_CYCLES)
  try {
    await doll.ready
    const { sprite } = doll
    const frameName = FARMER_PIN.portraitFrame
    if (!sprite.active || !scene.textures.get(sprite.texture.key).has(frameName)) return undefined
    // A packed look's frames are trimmed: the foot sits in the untrimmed frame (`realWidth`), which the stamp keeps.
    const frame = scene.textures.getFrame(sprite.texture.key, frameName)
    paintHeadPortrait(
      scene,
      { key, frame: frameName, radius, focusBelowHead, headAboveFoot: headAboveFootOf(npcId) },
      sprite.texture.key,
      sprite.originX * frame.realWidth,
      sprite.originY * frame.realHeight,
    )
    return key
  } finally {
    // The stamp is drawn at the next render: the look must still be there then.
    scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => doll.sprite.destroy())
  }
}
