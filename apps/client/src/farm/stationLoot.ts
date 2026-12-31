import type { UsePlace } from '@ff2/shared'
import { ACTION } from '../constants/interaction'
import { BarnRoom } from './rooms/BarnRoom'
import { CoopRoom, type Station } from './rooms/CoopRoom'
import type { Loot } from './TheftErrands'

/** An animal's bubbles open over its back: this share of its height from its feet. */
const OVER_BACK_SHARE = 0.7

/** What a visitor may take at a station of the coop or of the barn: the egg in a nest, an animal's milk. */
export function stationLoot(room: CoopRoom | BarnRoom | undefined, station: Station): Loot | undefined {
  if (room instanceof CoopRoom && station.kind === 'nest') return eggLoot(room, station)
  if (room instanceof BarnRoom && station.kind === 'animal') return milkLoot(room, station)
  return undefined
}

function eggLoot(room: CoopRoom, { index, tile, image }: Station): Loot {
  return {
    key: `nest:${index}`,
    request: { nest: index },
    place: { position: tile },
    isReady: () => room.hasEgg(index),
    picture: () => image,
    tapped: () => ({
      target: 'piece:nest',
      anchor: { x: image.x, y: image.y },
      tile,
      actions: [ACTION.steal],
      outline: { images: [image] },
    }),
  }
}

function milkLoot(room: BarnRoom, { index, tile }: Station): Loot | undefined {
  const stall = room.stalls[index]
  if (!stall) return undefined
  // An animal is milked at the open end of its stall.
  const place: UsePlace = { position: stall.position, spot: stall.approach }
  return {
    key: `stall:${index}`,
    request: { stall: index },
    place,
    isReady: () => stall.animal !== undefined && room.readyMilk(index) !== undefined,
    picture: () => stall.bucket,
    tapped: () => {
      const animal = stall.animal ?? stall.image
      return {
        target: 'piece:animal',
        anchor: { x: animal.x, y: animal.y - animal.displayHeight * OVER_BACK_SHARE },
        tile,
        actions: [ACTION.milk],
        outline: { images: [animal] },
      }
    },
  }
}
