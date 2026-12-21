import { VILLAGE_NPCS, isVillageNpcId } from '@ff2/shared'
import type Phaser from 'phaser'
import { headAboveFootOf } from '../../constants/village'
import { bakedHead } from '../headPortrait'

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
  if (!isVillageNpcId(npcId)) return undefined
  return bakedHead(scene, VILLAGE_NPCS[npcId].look, {
    key,
    radius,
    focusBelowHead,
    headAboveFoot: headAboveFootOf(npcId),
  })
}
