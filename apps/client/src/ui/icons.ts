import type Phaser from 'phaser'
import { ICONS_INFO_KEY, ICONS_KEY } from '../constants/entry'

interface IconSheetInfo {
  icons: readonly { id: string; index: number }[]
}

/** The frame of an atelier icon (export icones/icones.json) in the icon sheet, by its id. */
export function iconFrame(scene: Phaser.Scene, iconId: string): number {
  const info = scene.cache.json.get(ICONS_INFO_KEY) as IconSheetInfo | undefined
  const icon = info?.icons.find((entry) => entry.id === iconId)
  if (!icon) throw new Error(`no icon "${iconId}": run pnpm art:export`)
  return icon.index
}

export function addIcon(scene: Phaser.Scene, x: number, y: number, iconId: string): Phaser.GameObjects.Image {
  return scene.add.image(x, y, ICONS_KEY, iconFrame(scene, iconId))
}
