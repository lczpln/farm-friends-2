import { atDensity, vec2, WALK_SPEED_TILES_PER_SECOND, worldToTile } from '@ff2/shared'
import type Phaser from 'phaser'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { FigureShadow } from '../entities/FigureShadow'
import { depthOfFoot } from '../world/depth'
import { HIDE_AFTER_MS, WerewolfBush } from './WerewolfBush'
import type { Crossing, Thicket } from './werewolfLane'

export const WOLF_KEY = 'personagem_lobisomem'
const SPEED = WALK_SPEED_TILES_PER_SECOND * 3.25
const PREPARE_MS = 75
const CONTACT_FROM_END_MS = 225
const OVERLAP = atDensity(21)
export type Plant = Thicket & { image: Phaser.GameObjects.Image }

/** Beyond the middle of each clump the path continues under the leaves. Keep the far side hidden. */
function underLeaves(figure: Phaser.GameObjects.Sprite, left: number, right: number) {
  const origin = figure.x - figure.displayOriginX
  const start = Math.max(0, left - origin)
  const end = Math.min(figure.width, right - origin)
  figure.setCrop(start, 0, Math.max(0, end - start), figure.height)
  const cover = Math.min(figure.x - left, right - figure.x)
  const duck = Math.min(1, Math.max(0, 1 - cover / atDensity(24)))
  figure.y += Math.round(atDensity(4) * duck)
}

/** One short pass. All three sprites follow the same clock, even through a slow frame. */
export function startRun(scene: Phaser.Scene, { left, right }: Crossing<Plant>, east: boolean) {
  const sheet = scene.cache.json.get(WOLF_KEY) as AsepriteSheet
  const pivot = sheet.meta.pivot!
  const cycle = east ? 'galope-right' : 'galope-left'
  const stride = sheet.meta.frameTags.find((tag) => tag.name === cycle)!
  const frames = stride.to - stride.from + 1
  const poseMs = sheet.frames[cycle + ' 0']!.duration
  const figure = scene.add.sprite(0, 0, WOLF_KEY, cycle + ' 0').setVisible(false)
  figure.setOrigin(pivot.x / figure.width, pivot.y / figure.height)
  const shadow = new FigureShadow(scene, figure)
  shadow.scaleFoot(1.25)
  shadow.follow()
  const departure = new WerewolfBush(scene, (east ? left : right).image)
  const arrival = new WerewolfBush(scene, (east ? right : left).image)
  const heading = east ? 1 : -1
  const distance = right.x - left.x + 2 * OVERLAP
  const ground = worldToTile(distance, right.y - left.y, vec2())
  const travel = (Math.hypot(ground.x, ground.y) * 1000) / SPEED
  let elapsed = 0
  let arrived = false
  departure.strike(0, heading)

  return {
    update(deltaMs: number) {
      elapsed += deltaMs
      const ms = elapsed - PREPARE_MS
      if (!arrived && ms >= travel - CONTACT_FROM_END_MS) {
        arrival.strike(PREPARE_MS + travel - CONTACT_FROM_END_MS, heading, true)
        arrived = true
      }
      departure.update(elapsed)
      arrival.update(elapsed)
      figure.setVisible(ms >= 0 && ms < travel)
      if (figure.visible) {
        const t = east ? ms / travel : 1 - ms / travel
        const x = left.x - OVERLAP + t * distance
        const y = left.y - 1 + Math.min(1, Math.max(0, (x - left.x) / (right.x - left.x))) * (right.y - left.y)
        const pose = Math.floor(ms / poseMs) % frames
        figure.setFrame(cycle + ' ' + pose)
        figure.setPosition(Math.round(x), Math.round(y)).setDepth(depthOfFoot(y))
        underLeaves(figure, left.x, right.x)
      }
      shadow.follow()
      return ms >= travel + HIDE_AFTER_MS
    },
    destroy() {
      departure.destroy()
      arrival.destroy()
      shadow.destroy()
      figure.destroy()
    },
  }
}
