import type Phaser from 'phaser'
import { MAP_ID, doorCentre, vec2, type GameMap } from '@ff2/shared'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { ACTION, BUBBLE_ARC_RADIUS, BUBBLE_RADIUS, DOOR_TARGET_PREFIX } from '../../constants/interaction'
import type { Interactable } from '../../interaction/Interactable'
import type { Interactions } from '../../interaction/Interactions'
import { hangClosedPlaque } from '../../village/ClosedHomes'
import { keepOver } from '../hangOnPiece'

/** The door draws this far over the clinic's front. */
const DOOR_OVER_FRONT = 0.01

/** As in BuildingDoors, the closed panel is already painted into the front. */
export function bindClinicDoor(scene: Phaser.Scene, map: GameMap, interactions: Interactions) {
  const door = map.doors.find((d) => d.targetMap === MAP_ID.clinic)!
  const image = scene.children.getByName(door.name) as Phaser.GameObjects.Image
  interactions.addGate(door, image)
  const panel = scene.add.image(image.x, image.y, PIECES_ATLAS_KEY, 'clinica-porta_closed').setVisible(false)
  keepOver(image, panel, DOOR_OVER_FRONT)
  const plaque = hangClosedPlaque(scene, doorCentre(door), vec2(21, -90))
  const matches = (target: Interactable) => target.target === DOOR_TARGET_PREFIX + door.name
  return {
    door,
    matches,
    update(open: boolean) {
      plaque.setVisible(!open)
    },
    get selected() {
      return panel.visible
    },
    present(target: Interactable): Interactable {
      if (!matches(target)) return target
      const top = panel.getTopCenter()
      return {
        ...target,
        anchor: vec2(top.x, top.y + BUBBLE_ARC_RADIUS - BUBBLE_RADIUS - 4),
        actions: [ACTION.enter],
        outline: { images: [panel] },
        onSelection: (selected) => panel.setVisible(selected),
      }
    },
    open() {
      panel.setFrame('clinica-porta_open').setVisible(true)
    },
  }
}
