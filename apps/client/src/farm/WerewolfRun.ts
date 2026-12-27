import { atDensity, vec2, WALK_SPEED_TILES_PER_SECOND, worldToTile, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { FigureShadow } from '../entities/FigureShadow'
import { addIcon } from '../ui/icons'
import { depthOfFoot } from '../world/depth'
import { HIDE_AFTER_MS, WerewolfBush } from './WerewolfBush'
import { inView, type Crossing } from './werewolfLane'

export const WOLF_KEY = 'personagem_lobisomem'
// Throat offset from the pivot, keyed to each of the ten mirrored gallop poses.
const NECK_Y = [-16, -13, -8, -8, -11, -15, -16, -17, -17, -16]
const SPEED = WALK_SPEED_TILES_PER_SECOND * 3.25
const PREPARE_MS = 75
const CONTACT_FROM_END_MS = 225
const OVERLAP = atDensity(21)
export type Plant = Vec2 & { image: Phaser.GameObjects.Image }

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
export function startRun(scene: Phaser.Scene, { left, right, east }: Crossing<Plant>) {
  const sheet = scene.cache.json.get(WOLF_KEY) as AsepriteSheet
  const pivot = sheet.meta.pivot!
  const cycle = east ? 'galope-right' : 'galope-left'
  const stride = sheet.meta.frameTags.find((tag) => tag.name === cycle)!
  const frames = stride.to - stride.from + 1
  const poseMs = sheet.frames[cycle + ' 0']!.duration
  const figure = scene.add.sprite(0, 0, WOLF_KEY, cycle + ' 0').setVisible(false)
  figure.setOrigin(pivot.x / figure.width, pivot.y / figure.height)
  const tie = addIcon(scene, 0, 0, 'laco-xadrez').setDisplaySize(atDensity(7), atDensity(7)).setVisible(false)
  const shadow = new FigureShadow(scene, figure)
  shadow.scaleFoot(1.25)
  shadow.follow()
  const departure = new WerewolfBush(scene, (east ? left : right).image)
  const arrival = new WerewolfBush(scene, (east ? right : left).image)
  const heading = east ? 1 : -1
  const dx = right.x - left.x
  const dy = right.y - left.y
  const distance = Math.hypot(dx, dy)
  const ground = worldToTile(dx, dy, vec2())
  const travel = (Math.hypot(ground.x, ground.y) * 1000) / SPEED
  let elapsed = 0
  let arrived = false
  departure.strike(0, heading)

  return {
    /** After camera culling, while the neck has emerged from the departure canopy. */
    visibleInFrame() {
      const camera = scene.cameras.main
      return (
        figure.visible &&
        tie.visible &&
        inView(camera.worldView, tie) &&
        camera.renderList.includes(figure) &&
        camera.renderList.includes(tie)
      )
    },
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
      tie.setVisible(false)
      if (figure.visible) {
        const t = east ? ms / travel : 1 - ms / travel
        const x = left.x + t * dx
        const y = left.y - 1 + t * dy
        const pose = Math.floor(ms / poseMs) % frames
        figure.setFrame(cycle + ' ' + pose)
        figure.setPosition(Math.round(x), Math.round(y)).setDepth(depthOfFoot(y))
        // Reveal the leading edge, then hide the trailing edge within the native canopies.
        const entering = Math.max(0, OVERLAP - (1 - t) * distance)
        const leaving = Math.max(0, OVERLAP - t * distance)
        underLeaves(figure, left.x + leaving, right.x - entering)
        const neck = figure.x + heading * atDensity(8)
        if (neck - tie.displayWidth / 2 > left.x + leaving && neck + tie.displayWidth / 2 < right.x - entering) {
          tie
            .setPosition(neck, figure.y + NECK_Y[pose]!)
            .setDepth(figure.depth + 0.01)
            .setVisible(true)
        }
      }
      shadow.follow()
      return ms >= travel + HIDE_AFTER_MS
    },
    destroy() {
      departure.destroy()
      arrival.destroy()
      shadow.destroy()
      tie.destroy()
      figure.destroy()
    },
  }
}
