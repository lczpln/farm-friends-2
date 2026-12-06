import type Phaser from 'phaser'
import { ICONS_INFO_KEY, ICONS_KEY } from '../constants/entry'

interface IconSheetInfo {
  icons: readonly { id: string; index: number }[]
}

const framesBySheet = new WeakMap<object, Map<string, number>>()

/** The frame of an atelier icon (export icones/icones.json) in the icon sheet, by its id (looked up once). */
export function iconFrame(scene: Phaser.Scene, iconId: string): number {
  const info = scene.cache.json.get(ICONS_INFO_KEY) as IconSheetInfo | undefined
  if (!info) throw new Error('icon sheet info not loaded: run pnpm art:export')
  let frames = framesBySheet.get(info)
  if (!frames) {
    frames = new Map(info.icons.map((entry) => [entry.id, entry.index]))
    framesBySheet.set(info, frames)
  }
  const frame = frames.get(iconId)
  if (frame === undefined) throw new Error(`no icon "${iconId}": run pnpm art:export`)
  return frame
}

export function addIcon(scene: Phaser.Scene, x: number, y: number, iconId: string): Phaser.GameObjects.Image {
  return scene.add.image(x, y, ICONS_KEY, iconFrame(scene, iconId))
}
