import { placeholderTypeOf, tileToWorld, vec2, type GameMap, type MapZone, type PlaceholderType } from '@ff2/shared'
import Phaser from 'phaser'
import { PLACEHOLDER_BOX, PLACEHOLDER_COLOURS } from '../constants/placeholders'
import { LABEL_FONT_KEY } from '../constants/ui'
import { depthOfFoot } from './depth'
import type { Occluder } from './Occlusion'

/** A zone's tile rectangle (zones are drawn as rectangles in the map tools). */
function rectOf(zone: MapZone): { u0: number; v0: number; u1: number; v1: number } {
  const us = zone.area.map((corner) => corner.x)
  const vs = zone.area.map((corner) => corner.y)
  return { u0: Math.min(...us), v0: Math.min(...vs), u1: Math.max(...us), v1: Math.max(...vs) }
}

/** A drawn placeholder: its box (an occluder) and its place label (kept on screen by PlaceLabels). */
export interface PlaceholderBuilding {
  occluder: Occluder
  label: Phaser.GameObjects.BitmapText
}

/**
 * Draws every placeholder building zone as a lit iso box tinted by kind, with its name at its foot, y-sorted with
 * the world. The map's collision layer already blocks those cells; this is only the picture.
 */
export function createPlaceholderBuildings(scene: Phaser.Scene, map: GameMap): PlaceholderBuilding[] {
  const built: PlaceholderBuilding[] = []
  for (const zone of map.zones) {
    const type = placeholderTypeOf(zone.kind)
    if (type) built.push(drawBox(scene, zone, type))
  }
  return built
}

function drawBox(scene: Phaser.Scene, zone: MapZone, type: PlaceholderType): PlaceholderBuilding {
  const { u0, v0, u1, v1 } = rectOf(zone)
  const colours = PLACEHOLDER_COLOURS[type]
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

  const depth = depthOfFoot(front.y)
  const box = scene.add.graphics().setDepth(depth)
  box.fillStyle(colours.left).fillPoints([up(left), up(front), at(front), at(left)], true)
  box.fillStyle(colours.right).fillPoints([up(front), up(right), at(right), at(front)], true)
  box.fillStyle(colours.top).fillPoints([up(back), up(right), up(front), up(left)], true)
  box.lineStyle(PLACEHOLDER_BOX.outlineWidth, PLACEHOLDER_BOX.outlineColour)
  box.strokePoints([up(back), up(right), at(right), at(front), at(left), up(left)], true)
  box.strokePoints([up(left), up(front), up(right)], false)
  box.lineBetween(front.x, front.y - height, front.x, front.y)

  // The place's name at the box's foot, on its front faces (plain label style; players' names sit on chips).
  const label = scene.add
    .bitmapText(Math.round(front.x), Math.round(front.y - PLACEHOLDER_BOX.labelLift), LABEL_FONT_KEY, zone.name)
    .setOrigin(0.5, 1)
    .setDepth(depth + 1)
  const bounds = new Phaser.Geom.Rectangle(left.x, back.y - height, right.x - left.x, front.y - back.y + height)
  return { occluder: { objects: [box, label], bounds, footY: front.y }, label }
}
