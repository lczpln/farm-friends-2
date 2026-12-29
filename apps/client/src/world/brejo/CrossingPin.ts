import { onRiverCrossing, riverOpen, type BrejoTide, type Vec2, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { ACTION } from '../../constants/interaction'
import { ROAD_END_PIN } from '../../constants/trail'
import { groundTarget } from '../../interaction/Interactions'
import type { Interactable } from '../../interaction/Interactable'
import { PlacePin } from '../../trail/PlacePin'
import type { EdgePin, FreeBand } from '../../ui/EdgePin'
import { deckRise, marshGate, riverGate, screen } from './land'
import type { RiverCrossing } from './RiverCrossing'

export const frogIcon = 'placa-brejo'
export const bridgeIcon = 'desbloqueio-ponte'
export const frogDoor = 'door:brejo'
export const homeDoor = 'door:rio'

export class CrossingPin extends PlacePin {
  constructor(
    scene: Phaser.Scene,
    marsh: boolean,
    others: readonly (EdgePin | undefined)[],
    band: FreeBand,
    onTap: (point: Vec2) => void,
  ) {
    const gate = marsh ? marshGate : riverGate
    const point = screen(gate.x, gate.y)
    super(scene, { icon: marsh ? bridgeIcon : frogIcon, ...ROAD_END_PIN }, point, others, band, () => onTap(point))
  }
}

export function marshExit(): Interactable {
  return { ...groundTarget(marshGate, deckRise), target: homeDoor, actions: [ACTION.travel] }
}

export function riverTap(
  point: Vec2,
  tide: BrejoTide,
  player: Vec2,
  crossing?: RiverCrossing,
): Interactable | undefined {
  if (Math.abs(point.x - riverGate.x) > 0.65 || point.y > 9.56 || point.y < 0) return
  const atDoor = Math.floor(point.y) === Math.floor(riverGate.y)
  // At high water the gate cannot be selected, but the old fishing bank is still usable.
  if (!tide.canEnter && !atDoor && point.y >= 2) return
  const ground = groundTarget(vec2(riverGate.x, point.y))
  if (
    point.y < Math.floor(riverGate.y) ||
    !tide.canEnter ||
    (!riverOpen(tide) && (!onRiverCrossing(player.x, player.y) || ground.tile.y < player.y)) ||
    crossing?.exposed(tide, point) ||
    crossing?.exposed(tide, ground.tile)
  )
    return { ...ground, actions: [] }
  if (!atDoor) return ground
  return { ...ground, target: frogDoor, actions: riverOpen(tide) ? [ACTION.travel] : [] }
}
