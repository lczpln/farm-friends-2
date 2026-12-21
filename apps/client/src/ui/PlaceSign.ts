import { isBiome, isInteriorMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { INTERIOR_NAMES, type PlaceStyle } from '../constants/trail'
import type { FarmSession } from '../farm/FarmSession'
import { BiomeSign } from '../trail/BiomeSign'

/** Interiors share the farm scene. Replace a sign still hanging when the next doorway opens. */
const signs = new WeakMap<Phaser.Scene, BiomeSign>()

export function showPlaceSign(scene: Phaser.Scene, style: PlaceStyle, name: string): void {
  let sign = signs.get(scene)
  if (!sign) {
    sign = new BiomeSign(scene)
    signs.set(scene, sign)
    scene.events.once('shutdown', () => {
      signs.get(scene)?.destroy()
      signs.delete(scene)
    })
  }
  sign.showPlace(style, name)
}

export function showFarmSign(scene: Phaser.Scene, session: FarmSession, area?: string): void {
  if (isInteriorMap(area)) return showPlaceSign(scene, area, INTERIOR_NAMES[area])
  // A visitor carries their own player document. The host's name and biome come from the destination room.
  const name = session.visitedFarm ?? session.store.doc.farm.name
  if (name && isBiome(session.biome)) showPlaceSign(scene, session.biome, name)
}
