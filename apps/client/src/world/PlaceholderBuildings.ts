import { PLACEHOLDER_ZONE_KIND, tileToWorld, vec2, type GameMap, type MapZone } from '@ff2/shared'
import Phaser from 'phaser'
import { PLACEHOLDER_BOX } from '../constants/placeholders'
import { LABEL_FONT_KEY } from '../constants/ui'
import { placeWhole } from '../ui/entryText'
import { depthOfFoot } from './depth'

/** A zone's tile rectangle (zones are drawn as rectangles in the map tools). */
function rectOf(zone: MapZone): { u0: number; v0: number; u1: number; v1: number } {
  const us = zone.area.map((corner) => corner.x)
  const vs = zone.area.map((corner) => corner.y)
  return { u0: Math.min(...us), v0: Math.min(...vs), u1: Math.max(...us), v1: Math.max(...vs) }
}

/**
 * Draws every placeholder building zone as a lit iso box with its name, y-sorted with the world. The map's
 * collision layer already blocks those cells; this is only the picture.
 */
export function createPlaceholderBuildings(scene: Phaser.Scene, map: GameMap): void {
  for (const zone of map.zones) {
    if (zone.kind === PLACEHOLDER_ZONE_KIND) drawBox(scene, zone)
  }
}

function drawBox(scene: Phaser.Scene, zone: MapZone): void {
  const { u0, v0, u1, v1 } = rectOf(zone)
  const side = Math.min(u1 - u0, v1 - v0)
  const height = Phaser.Math.Clamp(
    side * PLACEHOLDER_BOX.heightPerTile,
    PLACEHOLDER_BOX.minHeight,
    PLACEHOLDER_BOX.maxHeight,
  )
  const back = tileToWorld(u0, v0, vec2())
  const right = tileToWorld(u1, v0, vec2())
  const front = tileToWorld(u1, v1, vec2())
  const left = tileToWorld(u0, v1, vec2())
  const up = (p: { x: number; y: number }) => new Phaser.Math.Vector2(p.x, p.y - height)
  const at = (p: { x: number; y: number }) => new Phaser.Math.Vector2(p.x, p.y)

  const box = scene.add.graphics().setDepth(depthOfFoot(front.y))
  box.fillStyle(PLACEHOLDER_BOX.leftColour).fillPoints([up(left), up(front), at(front), at(left)], true)
  box.fillStyle(PLACEHOLDER_BOX.rightColour).fillPoints([up(front), up(right), at(right), at(front)], true)
  box.fillStyle(PLACEHOLDER_BOX.topColour).fillPoints([up(back), up(right), up(front), up(left)], true)
  box.lineStyle(PLACEHOLDER_BOX.outlineWidth, PLACEHOLDER_BOX.outlineColour)
  box.strokePoints([up(back), up(right), at(right), at(front), at(left), up(left)], true)
  box.strokePoints([up(left), up(front), up(right)], false)
  box.lineBetween(front.x, front.y - height, front.x, front.y)

  const label = scene.add
    .bitmapText(0, 0, LABEL_FONT_KEY, zone.name)
    .setOrigin(0.5, 1)
    .setDepth(depthOfFoot(front.y) + 1)
  // On the middle of the top face, so the name stays with its box and never floats over the next one.
  label.setOrigin(0.5, 0.5)
  placeWhole(label, (left.x + right.x) / 2, (back.y + front.y) / 2 - height)
}
