import type { CharacterLook } from '@ff2/shared'
import type Phaser from 'phaser'
import { GATE_TAG } from '../constants/trail'
import { FARMER_PIN } from '../constants/ui'
import { headAboveFootOfLook } from '../constants/village'
import { bakedHead } from '../ui/headPortrait'

/**
 * A friend's head and shoulders for their gate's medallion (#639), cut from the look they walk in at the world's own
 * size, hat and all, like the farmer's pin. Painted once per look; undefined when it could not be.
 */
export async function gateHead(scene: Phaser.Scene, look: CharacterLook): Promise<string | undefined> {
  try {
    return await bakedHead(scene, look, {
      key: `${GATE_TAG.headKeyPrefix}${JSON.stringify(look)}`,
      radius: GATE_TAG.headRadius,
      focusBelowHead: FARMER_PIN.portraitFocusBelowHead,
      headAboveFoot: headAboveFootOfLook(look),
    })
  } catch (error) {
    console.error("[trail] could not paint a friend's head", error)
    return undefined
  }
}
