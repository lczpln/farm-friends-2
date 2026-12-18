import { doorCentre, farmOfGateDoor, tileToWorld, vec2, type GameMap, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { GATE_TAG } from '../constants/trail'
import { PaperTag } from '../ui/PaperTag'
import { shortName } from './gateTagName'

interface GateTag {
  tag: PaperTag
  /** The gate's middle on the ground (tiles). */
  at: Vec2
}

/**
 * The farm's name over every neighbour's gate on the trail (#337), on a villager's paper tag: it fades in as the farmer
 * walks up to the gate and out as they walk on, so a long trail never reads as a wall of labels.
 */
export class GateTags {
  private readonly tags: GateTag[] = []

  constructor(scene: Phaser.Scene, map: GameMap) {
    for (const door of map.doors) {
      const farm = farmOfGateDoor(door.name)
      if (farm === null) continue
      const at = doorCentre(door)
      const tag = new PaperTag(scene, shortName(farm), DEPTH.names, GATE_TAG.padX, GATE_TAG.padY)
      const foot = tileToWorld(at.x, at.y, vec2())
      tag.placeFoot(foot.x, foot.y - GATE_TAG.liftPx)
      this.tags.push({ tag, at })
    }
  }

  /** Fades each tag by how far the farmer stands from its gate; all fade while bubbles are open (they sit there). */
  update(farmer: Vec2, bubblesOpen: boolean): void {
    for (const { tag, at } of this.tags) {
      const distance = Math.hypot(at.x - farmer.x, at.y - farmer.y)
      const span = GATE_TAG.hideTiles - GATE_TAG.showTiles
      const near = Math.min(1, Math.max(0, (GATE_TAG.hideTiles - distance) / span))
      const target = bubblesOpen ? 0 : near
      tag.fadeTowards(target, GATE_TAG.fadeStep)
    }
  }
}
